// A flat's usage charges with their amount periods (openspec: usage-charges).
// Each write carries the owner check and the expected latest start in its
// statements (src/server/db/periods.ts), so a role lost or a period changed
// between the read and the write applies nothing. The server checks the
// same rules first to give the reason.
import {
  and,
  asc,
  eq,
  exists,
  gte,
  inArray,
  isNull,
  lte,
  ne,
  notExists,
  or,
  sql,
  type SQL,
} from 'drizzle-orm'
import type { IsoDate } from '#/lib/dates'
import {
  periodUndo,
  periodWrite,
  usageChargeSequence,
  type PeriodChange,
} from '#/server/db/periods'
import { monthOf } from '#/features/recurring-amounts/periods'
import {
  properties,
  usageChargeAmounts,
  usageChargeExceptions,
  usageCharges,
  type ChargeBasis,
  type ChargeKind,
} from '#/server/db/schema'
import {
  applyPeriodChange,
  atomicBatch,
  type Db,
} from '#/server/platform/db.server'
import { mayRecord, recordingGuard } from '#/server/db/plan'
import { inChunks } from '#/server/db/chunks'
import type { UsageChargePeriods } from './months'

export interface NewUsageCharge {
  actorId: string
  propertyId: string
  kind: ChargeKind
  basis: ChargeBasis
  /** Set for the kind `other`. */
  description: string | null
  /** Cents per month, or per occupant per month. */
  amount: number
  from: IsoDate
}

export interface UsageChargeWrite {
  actorId: string
  propertyId: string
  chargeId: string
  amount: number
  from: IsoDate
  latestStart: IsoDate
  /** True when `from` is the latest period's start: it is corrected. */
  corrects?: boolean
}

export interface UsageChargeExceptionWrite {
  actorId: string
  propertyId: string
  chargeId: string
  /** The month, `YYYY-MM`. */
  month: string
  /** The whole month's amount in cents. */
  amount: number
  note: string | null
}

/** An undo's expectation; no previous start means removing the charge. */
export interface UsageChargeUndo {
  actorId: string
  propertyId: string
  chargeId: string
  latestStart: IsoDate
  previousStart: IsoDate | null
}

export function usageChargeRepository(db: Db) {
  const one = sql`1`

  /**
   * The actor may record on the flat: an owner within their plan (openspec:
   * plus). The check inside each write.
   */
  const mayRecordOn = (actorId: string, propertyId: unknown) =>
    mayRecord(db, actorId, propertyId)

  /** The charge is the flat's and the actor owns the flat. */
  const ownsCharge = (actorId: string, propertyId: string, chargeId: string) =>
    recordingGuard(
      db,
      actorId,
      propertyId,
      exists(
        db
          .select({ one })
          .from(usageCharges)
          .where(
            and(
              eq(usageCharges.id, chargeId),
              eq(usageCharges.propertyId, propertyId),
            ),
          ),
      ),
    )

  return {
    /** The flat's usage charges with their periods, oldest first. */
    async forProperty(propertyId: string): Promise<UsageChargePeriods[]> {
      const byFlat = await this.forProperties([propertyId])
      return byFlat[propertyId] ?? []
    },

    /**
     * The usage charges of each flat with their periods, by flat id, in the
     * order `forProperty` gives. Every id has an entry.
     */
    async forProperties(
      propertyIds: string[],
    ): Promise<Record<string, UsageChargePeriods[]>> {
      if (propertyIds.length === 0) {
        return {}
      }
      const charges = await inChunks(propertyIds, (chunk) =>
        db
          .select()
          .from(usageCharges)
          .where(inArray(usageCharges.propertyId, chunk)),
      )
      if (charges.length === 0) {
        return Object.fromEntries(propertyIds.map((id) => [id, []]))
      }
      const amounts = await inChunks(propertyIds, (chunk) =>
        db
          .select({
            chargeId: usageChargeAmounts.usageChargeId,
            validFrom: usageChargeAmounts.validFrom,
            validTo: usageChargeAmounts.validTo,
            value: usageChargeAmounts.amount,
          })
          .from(usageChargeAmounts)
          .innerJoin(
            usageCharges,
            eq(usageCharges.id, usageChargeAmounts.usageChargeId),
          )
          .where(inArray(usageCharges.propertyId, chunk))
          .orderBy(asc(usageChargeAmounts.validFrom)),
      )
      const exceptions = await inChunks(propertyIds, (chunk) =>
        db
          .select({
            chargeId: usageChargeExceptions.usageChargeId,
            id: usageChargeExceptions.id,
            month: usageChargeExceptions.month,
            amount: usageChargeExceptions.amount,
            note: usageChargeExceptions.note,
          })
          .from(usageChargeExceptions)
          .innerJoin(
            usageCharges,
            eq(usageCharges.id, usageChargeExceptions.usageChargeId),
          )
          .where(inArray(usageCharges.propertyId, chunk))
          .orderBy(asc(usageChargeExceptions.month)),
      )
      return Object.fromEntries(
        propertyIds.map((propertyId) => {
          const result = charges
            .filter((charge) => charge.propertyId === propertyId)
            .map((charge) => ({
              id: charge.id,
              kind: charge.kind,
              basis: charge.basis,
              description: charge.description,
              periods: amounts
                .filter((a) => a.chargeId === charge.id)
                .map(({ validFrom, validTo, value }) => ({
                  validFrom,
                  validTo,
                  value,
                })),
              exceptions: exceptions
                .filter((e) => e.chargeId === charge.id)
                .map((e) => ({
                  id: e.id,
                  month: monthOf(e.month),
                  amount: e.amount,
                  note: e.note,
                })),
            }))
          // In the order they were started, so the pages keep a stable order.
          return [
            propertyId,
            result.sort(
              (a, b) =>
                (a.periods[0]?.validFrom ?? '').localeCompare(
                  b.periods[0]?.validFrom ?? '',
                ) || a.id.localeCompare(b.id),
            ),
          ]
        }),
      )
    },

    /**
     * The statements that add a usage charge with its first period, both or
     * neither, for `atomicBatch` alone (`add`) or with other changes. The
     * charge gets `chargeId`, so later statements of the batch can name it;
     * `appliedBy` tells whether it was added. `onlyIf` is a further condition
     * for adding it.
     */
    addChange(
      charge: NewUsageCharge,
      chargeId: string = crypto.randomUUID(),
      onlyIf?: SQL,
    ): PeriodChange {
      const { actorId, propertyId } = charge
      const insert = db
        .insert(usageCharges)
        .select(
          db
            .select({
              id: sql<string>`${chargeId}`.as('id'),
              propertyId: properties.id,
              kind: sql<ChargeKind>`${charge.kind}`.as('kind'),
              basis: sql<ChargeBasis>`${charge.basis}`.as('basis'),
              description: sql<string | null>`${charge.description}`.as(
                'description',
              ),
            })
            .from(properties)
            .where(
              and(
                eq(properties.id, propertyId),
                mayRecordOn(actorId, propertyId),
                onlyIf,
              ),
            ),
        )
        .returning({ id: usageCharges.id })
      return {
        statements: [
          insert,
          ...periodWrite(
            db,
            usageChargeSequence(
              chargeId,
              ownsCharge(actorId, propertyId, chargeId),
            ),
            { value: charge.amount, from: charge.from, latestStart: null },
          ).statements,
        ],
        appliedBy: insert,
      }
    },

    /**
     * Adds a usage charge with its first period, both or neither. Returns
     * its id, or null when the actor isn't an owner.
     */
    async add(charge: NewUsageCharge): Promise<string | null> {
      const chargeId = crypto.randomUUID()
      return (await applyPeriodChange(db, this.addChange(charge, chargeId)))
        ? chargeId
        : null
    },

    /**
     * The statements of a new amount from `write.from`, or a correction of
     * the latest period, for `atomicBatch`.
     */
    amountChange(write: UsageChargeWrite): PeriodChange {
      return periodWrite(
        db,
        usageChargeSequence(
          write.chargeId,
          ownsCharge(write.actorId, write.propertyId, write.chargeId),
        ),
        {
          value: write.amount,
          from: write.from,
          latestStart: write.latestStart,
          corrects: write.corrects,
        },
      )
    },

    /** A new amount from `write.from`, or a correction of the latest. */
    setAmount(write: UsageChargeWrite): Promise<boolean> {
      return applyPeriodChange(db, this.amountChange(write))
    },

    /**
     * The statements that set a usage charge's one-off amount for a month,
     * replacing the one it has (openspec: usage-charges, "A one-off usage
     * charge for a month"). The delete and the insert carry the same guards,
     * so both apply or neither: the actor owns the flat, the charge is the
     * flat's and a period of it covers the month. `appliedBy` tells whether
     * it applied.
     */
    exceptionChange(write: UsageChargeExceptionWrite): PeriodChange {
      const { actorId, propertyId, chargeId } = write
      const first = `${write.month}-01`
      const guard = and(
        ownsCharge(actorId, propertyId, chargeId),
        exists(
          db
            .select({ one })
            .from(usageChargeAmounts)
            .where(
              and(
                eq(usageChargeAmounts.usageChargeId, chargeId),
                lte(usageChargeAmounts.validFrom, first),
                or(
                  isNull(usageChargeAmounts.validTo),
                  gte(usageChargeAmounts.validTo, first),
                ),
              ),
            ),
        ),
      )
      const insert = db
        .insert(usageChargeExceptions)
        .select(
          db
            .select({
              id: sql<string>`${crypto.randomUUID()}`.as('id'),
              usageChargeId: usageCharges.id,
              month: sql<string>`${first}`.as('month'),
              amount: sql<number>`${write.amount}`.as('amount'),
              note: sql<string | null>`${write.note}`.as('note'),
            })
            .from(usageCharges)
            .where(
              and(
                eq(usageCharges.id, chargeId),
                eq(usageCharges.propertyId, propertyId),
                guard,
              ),
            ),
        )
        .returning({ id: usageChargeExceptions.id })
      return {
        statements: [
          db
            .delete(usageChargeExceptions)
            .where(
              and(
                eq(usageChargeExceptions.usageChargeId, chargeId),
                eq(usageChargeExceptions.month, first),
                guard,
              ),
            ),
          insert,
        ],
        appliedBy: insert,
      }
    },

    /** Sets a one-off amount for a month (exceptionChange). Returns whether it applied. */
    setException(write: UsageChargeExceptionWrite): Promise<boolean> {
      return applyPeriodChange(db, this.exceptionChange(write))
    },

    /**
     * Removes a one-off month by id, scoped to the flat through its usage
     * charge. False for an id that isn't the flat's, or for a non-owner.
     */
    async removeException(remove: {
      actorId: string
      propertyId: string
      id: string
    }): Promise<boolean> {
      const removal = db
        .delete(usageChargeExceptions)
        .where(
          and(
            eq(usageChargeExceptions.id, remove.id),
            inArray(
              usageChargeExceptions.usageChargeId,
              db
                .select({ id: usageCharges.id })
                .from(usageCharges)
                .where(eq(usageCharges.propertyId, remove.propertyId)),
            ),
            mayRecordOn(remove.actorId, remove.propertyId),
          ),
        )
        .returning({ id: usageChargeExceptions.id })
      return (await atomicBatch(db, [removal])).applied(removal)
    },

    /**
     * Undoes the latest change: deletes the latest period and reopens the
     * previous one, or removes the charge with its only period.
     */
    async undoLatest(undo: UsageChargeUndo): Promise<boolean> {
      const { actorId, propertyId, chargeId, latestStart } = undo
      if (undo.previousStart !== null) {
        return applyPeriodChange(
          db,
          periodUndo(
            db,
            usageChargeSequence(
              chargeId,
              ownsCharge(actorId, propertyId, chargeId),
            ),
            { latestStart, previousStart: undo.previousStart },
          ),
        )
      }
      const removal = db
        .delete(usageCharges)
        .where(
          and(
            eq(usageCharges.id, chargeId),
            eq(usageCharges.propertyId, propertyId),
            mayRecordOn(actorId, propertyId),
            exists(
              db
                .select({ one })
                .from(usageChargeAmounts)
                .where(
                  and(
                    eq(usageChargeAmounts.usageChargeId, chargeId),
                    eq(usageChargeAmounts.validFrom, latestStart),
                  ),
                ),
            ),
            notExists(
              db
                .select({ one })
                .from(usageChargeAmounts)
                .where(
                  and(
                    eq(usageChargeAmounts.usageChargeId, chargeId),
                    ne(usageChargeAmounts.validFrom, latestStart),
                  ),
                ),
            ),
          ),
        )
        .returning({ id: usageCharges.id })
      return (await atomicBatch(db, [removal])).applied(removal)
    },
  }
}

export type UsageChargeRepository = ReturnType<typeof usageChargeRepository>
