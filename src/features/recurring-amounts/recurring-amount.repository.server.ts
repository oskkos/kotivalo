// A flat's rent, charges, financing charges and financing charge treatment
// as periods (openspec: recurring-amounts). Writes run in one atomically() batch and carry their
// checks in the statements: the actor must be an owner, and a write applies
// only to the latest period it was validated against, so two writes at once
// can't leave overlapping periods.
import {
  and,
  asc,
  eq,
  exists,
  inArray,
  lte,
  notExists,
  or,
  isNull,
  gte,
  sql,
  type SQL,
} from 'drizzle-orm'
import type { IsoDate } from '#/lib/dates'
import {
  financingCharges,
  financingTreatments,
  properties,
  recurringAmountExceptions,
  recurringAmounts,
  type FinancingTreatment,
  type RecurringAmountKind,
} from '#/server/db/schema'
import {
  periodUndo,
  periodStartEarlier,
  periodWrite,
  type PeriodChange,
  type PeriodSequence,
} from '#/server/db/periods'
import {
  applyPeriodChange,
  atomicBatch,
  atomically,
  type Db,
} from '#/server/platform/db.server'
import { mayRecord, recordingGuard } from '#/server/db/plan'
import { monthOf, type MonthException, type Period } from './periods'
import { inChunks } from '#/server/db/chunks'

/** One of a flat's financing charges with its periods, oldest first. */
export interface FinancingCharge {
  id: string
  /** Null for the charge made when financing charges became several. */
  name: string | null
  periods: Period<number>[]
}

export interface RecurringAmounts {
  /** The maintenance charge's periods, oldest first. */
  amounts: Record<'maintenance_charge', Period<number>[]>
  /** Ordered by their first period's start, then name. */
  financingCharges: FinancingCharge[]
  /** Oldest first. */
  treatments: Period<FinancingTreatment>[]
  /**
   * The one-off months by sequence, oldest first: `maintenance` or a
   * financing charge's id (openspec: recurring-amounts, "A one-off charge
   * for a month"). A sequence without any has no entry.
   */
  exceptions: Partial<Record<string, MonthException[]>>
}

/** A one-off month to set; the sequence is `kind` and `chargeId`. */
export interface ChargeExceptionWrite extends Sequence {
  propertyId: string
  actorId: string
  /** The month `YYYY-MM`. */
  month: string
  amount: number
  note: string | null
}

/**
 * A sequence of periods: the rent, the maintenance charge, or one financing
 * charge, named by `chargeId` (required for `financing_charge`).
 */
export interface Sequence {
  kind: RecurringAmountKind
  chargeId?: string
}

/** A financing charge to add with its first period. */
export interface NewFinancingCharge {
  propertyId: string
  actorId: string
  chargeId: string
  name: string
  amount: number
  from: IsoDate
}

/** An undo's expectation: the latest and previous periods' starts as read. */
interface Undo {
  propertyId: string
  actorId: string
  latestStart: IsoDate
  previousStart: IsoDate | null
}

/** A write's expectation: the latest period's start as read, or none. */
export interface Expected {
  propertyId: string
  actorId: string
  latestStart: IsoDate | null
  from: IsoDate
}

const emptyAmounts = (): RecurringAmounts => ({
  amounts: { maintenance_charge: [] },
  financingCharges: [],
  treatments: [],
  exceptions: {},
})

/** One flat's exception rows, oldest first, by sequence key. */
function exceptionsOf(
  rows: (typeof recurringAmountExceptions.$inferSelect)[],
): Partial<Record<string, MonthException[]>> {
  const byKey: Partial<Record<string, MonthException[]>> = {}
  for (const row of rows) {
    const key =
      row.kind === 'financing_charge'
        ? (row.financingChargeId ?? 'financing_charge')
        : 'maintenance'
    ;(byKey[key] ??= []).push({
      id: row.id,
      month: monthOf(row.month),
      amount: row.amount,
      note: row.note,
    })
  }
  return byKey
}

export function recurringAmountRepository(db: Db) {
  /**
   * The actor may record on the flat: an owner within their plan (openspec:
   * plus). The check inside each write.
   */
  const mayRecordOn = (actorId: string, propertyId: unknown) =>
    mayRecord(db, actorId, propertyId)

  /**
   * The financing charge is the flat's, so a new period can't join another
   * flat's charge. Updates need no check: they match the flat's own rows.
   */
  const chargeOfFlat = (chargeId: string, propertyId: string) =>
    exists(
      db
        .select({ one: sql`1` })
        .from(financingCharges)
        .where(
          and(
            eq(financingCharges.id, chargeId),
            eq(financingCharges.propertyId, propertyId),
          ),
        ),
    )

  const amountScope = (propertyId: string, sequence: Sequence) => {
    if (sequence.kind !== 'financing_charge') {
      return and(
        eq(recurringAmounts.propertyId, propertyId),
        eq(recurringAmounts.kind, sequence.kind),
      )
    }
    if (sequence.chargeId === undefined) {
      throw new Error('A financing charge period needs its charge')
    }
    return and(
      eq(recurringAmounts.propertyId, propertyId),
      eq(recurringAmounts.kind, 'financing_charge'),
      eq(recurringAmounts.financingChargeId, sequence.chargeId),
    )
  }

  /** The exception rows of one sequence of the flat. */
  const exceptionScope = (propertyId: string, sequence: Sequence) =>
    sequence.kind === 'financing_charge'
      ? and(
          eq(recurringAmountExceptions.propertyId, propertyId),
          eq(
            recurringAmountExceptions.financingChargeId,
            sequence.chargeId ?? '',
          ),
        )
      : and(
          eq(recurringAmountExceptions.propertyId, propertyId),
          eq(recurringAmountExceptions.kind, sequence.kind),
        )

  /** A charge's sequence: the maintenance charge or one financing charge. */
  const amountSequence = (
    propertyId: string,
    actorId: string,
    sequence: Sequence,
  ): PeriodSequence => ({
    table: recurringAmounts,
    validFrom: recurringAmounts.validFrom,
    validTo: recurringAmounts.validTo,
    value: recurringAmounts.amount,
    valueKey: 'amount',
    scope: amountScope(propertyId, sequence),
    parent: {
      table: properties,
      where: and(
        eq(properties.id, propertyId),
        sequence.chargeId === undefined
          ? undefined
          : chargeOfFlat(sequence.chargeId, propertyId),
      ),
      columns: {
        propertyId: properties.id,
        kind: sql<RecurringAmountKind>`${sequence.kind}`.as('kind'),
        financingChargeId: sql<string | null>`${sequence.chargeId ?? null}`.as(
          'financing_charge_id',
        ),
      },
    },
    owned: recordingGuard(db, actorId, propertyId),
    // With its only period undone, the amount is no longer set.
    firstRemovable: true,
  })

  /** The flat's financing charge treatment. */
  const treatmentSequence = (
    propertyId: string,
    actorId: string,
  ): PeriodSequence => ({
    table: financingTreatments,
    validFrom: financingTreatments.validFrom,
    validTo: financingTreatments.validTo,
    value: financingTreatments.treatment,
    valueKey: 'treatment',
    scope: eq(financingTreatments.propertyId, propertyId),
    parent: {
      table: properties,
      where: eq(properties.id, propertyId),
      columns: { propertyId: properties.id },
    },
    owned: recordingGuard(db, actorId, propertyId),
    firstRemovable: true,
  })

  /**
   * Sets an amount from `from`: on the latest period's start it corrects
   * that period, otherwise it closes the latest period the day before and
   * adds a new one.
   */
  const amountChange = (write: Expected & Sequence & { amount: number }) =>
    periodWrite(db, amountSequence(write.propertyId, write.actorId, write), {
      value: write.amount,
      from: write.from,
      latestStart: write.latestStart,
      corrects: write.latestStart === write.from,
    })

  return {
    async forProperty(propertyId: string): Promise<RecurringAmounts> {
      const byFlat = await this.forProperties([propertyId])
      return byFlat[propertyId] ?? emptyAmounts()
    },

    /**
     * The charges, financing charges and treatments of each flat, by flat
     * id. Every id has an entry, empty for a flat without any.
     */
    async forProperties(
      propertyIds: string[],
    ): Promise<Record<string, RecurringAmounts>> {
      if (propertyIds.length === 0) {
        return {}
      }
      const [amountRows, chargeRows, treatmentRows, exceptionRows] =
        await Promise.all([
          inChunks(propertyIds, (chunk) =>
            db
              .select()
              .from(recurringAmounts)
              .where(inArray(recurringAmounts.propertyId, chunk))
              .orderBy(asc(recurringAmounts.validFrom)),
          ),
          inChunks(propertyIds, (chunk) =>
            db
              .select()
              .from(financingCharges)
              .where(inArray(financingCharges.propertyId, chunk)),
          ),
          inChunks(propertyIds, (chunk) =>
            db
              .select()
              .from(financingTreatments)
              .where(inArray(financingTreatments.propertyId, chunk))
              .orderBy(asc(financingTreatments.validFrom)),
          ),
          inChunks(propertyIds, (chunk) =>
            db
              .select()
              .from(recurringAmountExceptions)
              .where(inArray(recurringAmountExceptions.propertyId, chunk))
              .orderBy(asc(recurringAmountExceptions.month)),
          ),
        ])
      const period = (row: (typeof amountRows)[number]) => ({
        validFrom: row.validFrom,
        validTo: row.validTo,
        value: row.amount,
      })
      return Object.fromEntries(
        propertyIds.map((propertyId) => {
          const flatAmounts = amountRows.filter(
            (row) => row.propertyId === propertyId,
          )
          const charges: FinancingCharge[] = chargeRows
            .filter((row) => row.propertyId === propertyId)
            .map((row) => ({
              id: row.id,
              name: row.name,
              periods: flatAmounts
                .filter((amount) => amount.financingChargeId === row.id)
                .map(period),
            }))
            .sort(
              (a, b) =>
                (a.periods[0]?.validFrom ?? '').localeCompare(
                  b.periods[0]?.validFrom ?? '',
                ) || (a.name ?? '').localeCompare(b.name ?? '', 'fi'),
            )
          return [
            propertyId,
            {
              amounts: {
                maintenance_charge: flatAmounts
                  .filter((row) => row.kind === 'maintenance_charge')
                  .map(period),
              },
              financingCharges: charges,
              exceptions: exceptionsOf(
                exceptionRows.filter((row) => row.propertyId === propertyId),
              ),
              treatments: treatmentRows
                .filter((row) => row.propertyId === propertyId)
                .map((row) => ({
                  validFrom: row.validFrom,
                  validTo: row.validTo,
                  value: row.treatment,
                })),
            },
          ]
        }),
      )
    },

    /**
     * The statements that set an amount from `from`: on the latest period's
     * start they correct that period, otherwise they close it the day before
     * and add a new one. For `atomicBatch` with other changes.
     */
    amountChange,

    /** Sets an amount from `from` (amountChange). Returns whether it applied. */
    setAmount(
      write: Expected & Sequence & { amount: number },
    ): Promise<boolean> {
      return applyPeriodChange(db, amountChange(write))
    },

    /**
     * Deletes the latest period and makes the previous one current again;
     * with no previous period (`previousStart` null) the amount is no longer
     * set, and a financing charge is removed with its last period.
     * `latestStart` and `previousStart` are the periods the caller read.
     * Returns whether it applied.
     */
    async undoLatestAmount(undo: Undo & Sequence): Promise<boolean> {
      const { propertyId, latestStart, previousStart } = undo
      const change = periodUndo(
        db,
        amountSequence(propertyId, undo.actorId, undo),
        { latestStart, previousStart },
      )
      const chargeId = undo.chargeId
      if (previousStart !== null) {
        return applyPeriodChange(db, change)
      }
      if (chargeId === undefined) {
        // The maintenance charge unset takes its one-off months with it, only
        // once no period is left, so another write's new period keeps them.
        const outcome = await atomicBatch(db, [
          ...change.statements,
          db.delete(recurringAmountExceptions).where(
            and(
              eq(recurringAmountExceptions.propertyId, propertyId),
              eq(recurringAmountExceptions.kind, 'maintenance_charge'),
              mayRecordOn(undo.actorId, propertyId),
              notExists(
                db
                  .select({ one: sql`1` })
                  .from(recurringAmounts)
                  .where(amountScope(propertyId, undo)),
              ),
            ),
          ),
        ])
        return outcome.applied(change.appliedBy)
      }
      const outcome = await atomicBatch(db, [
        ...change.statements,
        // The charge goes with its last period, only once none is left, so
        // another write's new period keeps it.
        db.delete(financingCharges).where(
          and(
            eq(financingCharges.id, chargeId),
            eq(financingCharges.propertyId, propertyId),
            mayRecordOn(undo.actorId, propertyId),
            notExists(
              db
                .select({ one: sql`1` })
                .from(recurringAmounts)
                .where(eq(recurringAmounts.financingChargeId, chargeId)),
            ),
          ),
        ),
      ])
      return outcome.applied(change.appliedBy)
    },

    /**
     * The statements that add a financing charge with its first period, both
     * or neither: the period's statements require the charge the first
     * statement adds. For `atomicBatch`, alone (`addFinancingCharge`) or with
     * other changes; `appliedBy` tells whether it applied. `onlyIf` is a
     * further condition for adding the charge.
     */
    addFinancingChargeChange(
      add: NewFinancingCharge,
      onlyIf?: SQL,
    ): PeriodChange {
      const { propertyId, actorId, chargeId, name, from } = add
      const amount = amountChange({
        propertyId,
        actorId,
        kind: 'financing_charge',
        chargeId,
        amount: add.amount,
        from,
        latestStart: null,
      })
      return {
        statements: [
          db.insert(financingCharges).select(
            db
              .select({
                id: sql<string>`${chargeId}`.as('id'),
                propertyId: properties.id,
                name: sql<string>`${name}`.as('name'),
              })
              .from(properties)
              .where(
                and(
                  eq(properties.id, propertyId),
                  mayRecordOn(actorId, propertyId),
                  onlyIf,
                ),
              ),
          ),
          ...amount.statements,
        ],
        appliedBy: amount.appliedBy,
      }
    },

    /** Adds a financing charge with its first period. Returns whether it applied. */
    addFinancingCharge(add: NewFinancingCharge): Promise<boolean> {
      return applyPeriodChange(db, this.addFinancingChargeChange(add))
    },

    /** Renames a financing charge of the flat. Returns whether it applied. */
    async renameFinancingCharge(rename: {
      propertyId: string
      actorId: string
      chargeId: string
      name: string
    }): Promise<boolean> {
      const { propertyId, actorId, chargeId, name } = rename
      const [updated] = await atomically(db, [
        db
          .update(financingCharges)
          .set({ name })
          .where(
            and(
              eq(financingCharges.id, chargeId),
              eq(financingCharges.propertyId, propertyId),
              mayRecordOn(actorId, propertyId),
            ),
          )
          .returning({ id: financingCharges.id }),
      ])
      return updated.length > 0
    },

    /**
     * The statements that set a sequence's one-off amount for a month,
     * replacing the one it has (openspec: recurring-amounts, "A one-off charge
     * for a month"). The delete and the insert carry the same guards, so both
     * apply or neither: the actor owns the flat, the charge is the flat's and
     * a period of it covers the month. `appliedBy` tells whether it applied.
     */
    exceptionChange(write: ChargeExceptionWrite): PeriodChange {
      const { propertyId, actorId, kind, chargeId } = write
      const first = `${write.month}-01`
      const sequence = exceptionScope(propertyId, write)
      const guard = and(
        mayRecordOn(actorId, propertyId),
        chargeId === undefined ? undefined : chargeOfFlat(chargeId, propertyId),
        exists(
          db
            .select({ one: sql`1` })
            .from(recurringAmounts)
            .where(
              and(
                amountScope(propertyId, write),
                lte(recurringAmounts.validFrom, first),
                or(
                  isNull(recurringAmounts.validTo),
                  gte(recurringAmounts.validTo, first),
                ),
              ),
            ),
        ),
      )
      const insert = db
        .insert(recurringAmountExceptions)
        .select(
          db
            .select({
              id: sql<string>`${crypto.randomUUID()}`.as('id'),
              propertyId: properties.id,
              kind: sql<RecurringAmountKind>`${kind}`.as('kind'),
              financingChargeId: sql<string | null>`${chargeId ?? null}`.as(
                'financing_charge_id',
              ),
              month: sql<string>`${first}`.as('month'),
              amount: sql<number>`${write.amount}`.as('amount'),
              note: sql<string | null>`${write.note}`.as('note'),
            })
            .from(properties)
            .where(and(eq(properties.id, propertyId), guard)),
        )
        .returning({ id: recurringAmountExceptions.id })
      return {
        statements: [
          db
            .delete(recurringAmountExceptions)
            .where(
              and(sequence, eq(recurringAmountExceptions.month, first), guard),
            ),
          insert,
        ],
        appliedBy: insert,
      }
    },

    /** Sets a one-off amount for a month (exceptionChange). Returns whether it applied. */
    setException(write: ChargeExceptionWrite): Promise<boolean> {
      return applyPeriodChange(db, this.exceptionChange(write))
    },

    /**
     * Removes a one-off month by id, scoped to the flat. Returns whether it
     * applied: false for an id that isn't the flat's, or for a non-owner.
     */
    async removeException(remove: {
      propertyId: string
      actorId: string
      id: string
    }): Promise<boolean> {
      const [removed] = await atomically(db, [
        db
          .delete(recurringAmountExceptions)
          .where(
            and(
              eq(recurringAmountExceptions.id, remove.id),
              eq(recurringAmountExceptions.propertyId, remove.propertyId),
              mayRecordOn(remove.actorId, remove.propertyId),
            ),
          )
          .returning({ id: recurringAmountExceptions.id }),
      ])
      return removed.length > 0
    },

    /** Sets the financing charge treatment from `from`, like setAmount. */
    setTreatment(
      write: Expected & { treatment: FinancingTreatment },
    ): Promise<boolean> {
      return applyPeriodChange(
        db,
        periodWrite(db, treatmentSequence(write.propertyId, write.actorId), {
          value: write.treatment,
          from: write.from,
          latestStart: write.latestStart,
          corrects: write.latestStart === write.from,
        }),
      )
    },

    /**
     * Sets the treatment from a date before the first period's start
     * (periodStartEarlier). Returns whether it applied.
     */
    setTreatmentBefore(write: {
      propertyId: string
      actorId: string
      treatment: FinancingTreatment
      from: IsoDate
      firstStart: IsoDate
      firstValue: FinancingTreatment
    }): Promise<boolean> {
      return applyPeriodChange(
        db,
        periodStartEarlier(
          db,
          treatmentSequence(write.propertyId, write.actorId),
          {
            value: write.treatment,
            from: write.from,
            firstStart: write.firstStart,
            firstValue: write.firstValue,
          },
        ),
      )
    },

    /** Undoes the latest treatment change, like undoLatestAmount. */
    undoLatestTreatment(undo: Undo): Promise<boolean> {
      return applyPeriodChange(
        db,
        periodUndo(db, treatmentSequence(undo.propertyId, undo.actorId), undo),
      )
    },
  }
}

export type RecurringAmountRepository = ReturnType<
  typeof recurringAmountRepository
>
