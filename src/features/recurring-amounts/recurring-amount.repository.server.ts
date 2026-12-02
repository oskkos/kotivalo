// A flat's rent, charges, financing charges and financing charge treatment
// as periods (openspec: recurring-amounts). Writes run in one atomically() batch and carry their
// checks in the statements: the actor must be an owner, and a write applies
// only to the latest period it was validated against, so two writes at once
// can't leave overlapping periods.
import { and, asc, eq, exists, inArray, notExists, sql } from 'drizzle-orm'
import type { IsoDate } from '#/lib/dates'
import {
  financingCharges,
  financingTreatments,
  properties,
  propertyAccess,
  recurringAmounts,
  type FinancingTreatment,
  type RecurringAmountKind,
} from '#/server/db/schema'
import {
  periodUndo,
  periodWrite,
  type PeriodSequence,
} from '#/server/db/periods'
import {
  applyPeriodChange,
  atomically,
  type Db,
} from '#/server/platform/db.server'
import type { Period } from './periods'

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
}

/**
 * A sequence of periods: the rent, the maintenance charge, or one financing
 * charge, named by `chargeId` (required for `financing_charge`).
 */
export interface Sequence {
  kind: RecurringAmountKind
  chargeId?: string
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
})

export function recurringAmountRepository(db: Db) {
  /** The actor owns the flat: the check inside each write. */
  const isOwner = (actorId: string, propertyId: string) =>
    exists(
      db
        .select({ one: sql`1` })
        .from(propertyAccess)
        .where(
          and(
            eq(propertyAccess.propertyId, propertyId),
            eq(propertyAccess.userId, actorId),
            eq(propertyAccess.role, 'owner'),
          ),
        ),
    )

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
    owned: isOwner(actorId, propertyId),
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
    owned: isOwner(actorId, propertyId),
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
      const [amountRows, chargeRows, treatmentRows] = await Promise.all([
        db
          .select()
          .from(recurringAmounts)
          .where(inArray(recurringAmounts.propertyId, propertyIds))
          .orderBy(asc(recurringAmounts.validFrom)),
        db
          .select()
          .from(financingCharges)
          .where(inArray(financingCharges.propertyId, propertyIds)),
        db
          .select()
          .from(financingTreatments)
          .where(inArray(financingTreatments.propertyId, propertyIds))
          .orderBy(asc(financingTreatments.validFrom)),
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
      if (previousStart !== null || chargeId === undefined) {
        return applyPeriodChange(db, change)
      }
      const results = await atomically(db, [
        ...change.statements,
        // The charge goes with its last period, only once none is left, so
        // another write's new period keeps it.
        db.delete(financingCharges).where(
          and(
            eq(financingCharges.id, chargeId),
            eq(financingCharges.propertyId, propertyId),
            isOwner(undo.actorId, propertyId),
            notExists(
              db
                .select({ one: sql`1` })
                .from(recurringAmounts)
                .where(eq(recurringAmounts.financingChargeId, chargeId)),
            ),
          ),
        ),
      ])
      return change.applied(results.slice(0, change.statements.length))
    },

    /**
     * Adds a financing charge with its first period, both or neither: the
     * period's statements require the charge the first statement adds.
     * Returns whether it applied.
     */
    async addFinancingCharge(add: {
      propertyId: string
      actorId: string
      chargeId: string
      name: string
      amount: number
      from: IsoDate
    }): Promise<boolean> {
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
      const results = await atomically(db, [
        db.insert(financingCharges).select(
          db
            .select({
              id: sql<string>`${chargeId}`.as('id'),
              propertyId: properties.id,
              name: sql<string>`${name}`.as('name'),
            })
            .from(properties)
            .where(
              and(eq(properties.id, propertyId), isOwner(actorId, propertyId)),
            ),
        ),
        ...amount.statements,
      ])
      return amount.applied(results.slice(1))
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
              isOwner(actorId, propertyId),
            ),
          )
          .returning({ id: financingCharges.id }),
      ])
      return updated.length > 0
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
