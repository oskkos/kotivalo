// A tenancy's rent increase terms (openspec: rent-increases, "A tenancy's
// rent increase terms"). One row per tenancy; editing overwrites it, because
// the terms record what the lease says and are not a value in force over
// time. A write carries the recording check and the tenancy belonging to the
// flat, so a role lost between the read and the write changes nothing. The
// server checks the same rules first to give the reason.
import { and, eq, exists, inArray, sql } from 'drizzle-orm'
import type { IsoDate } from '#/lib/dates'
import { inChunks } from '#/server/db/chunks'
import { mayRecord } from '#/server/db/plan'
import {
  rentIncreaseTerms,
  tenancies,
  type IncreaseMethod,
} from '#/server/db/schema'
import { atomically, type Db } from '#/server/platform/db.server'

/** What a tenancy's lease says about rent increases. */
export interface RentIncreaseTerms {
  tenancyId: string
  /** 1–12. */
  reviewMonth: number
  firstYear: number
  method: IncreaseMethod
  /** Basis points a year; only for `percentage`. */
  percentage: number | null
  /** The month's first day; only for `index`. */
  referenceMonth: IsoDate | null
  /** The point figure of the reference month; only for `index`. */
  referenceFigure: number | null
  /** Cents; only for `index`. */
  referenceRent: number | null
}

export type TermsWrite = Omit<RentIncreaseTerms, 'tenancyId'>

/** Whether a write added the terms or edited the ones there were. */
export type TermsOutcome = 'added' | 'edited'

const columns = {
  tenancyId: rentIncreaseTerms.tenancyId,
  reviewMonth: rentIncreaseTerms.reviewMonth,
  firstYear: rentIncreaseTerms.firstYear,
  method: rentIncreaseTerms.method,
  percentage: rentIncreaseTerms.percentage,
  referenceMonth: rentIncreaseTerms.referenceMonth,
  referenceFigure: rentIncreaseTerms.referenceFigure,
  referenceRent: rentIncreaseTerms.referenceRent,
}

export function rentIncreaseTermsRepository(db: Db) {
  /** The tenancy is the flat's, and the actor may record on the flat. */
  const mayRecordOnTenancy = (
    actorId: string,
    propertyId: string,
    tenancyId: string,
  ) =>
    and(
      mayRecord(db, actorId, propertyId),
      exists(
        db
          .select({ one: sql`1` })
          .from(tenancies)
          .where(
            and(
              eq(tenancies.id, tenancyId),
              eq(tenancies.propertyId, propertyId),
            ),
          ),
      ),
    )

  return {
    /** The terms of the tenancies; a tenancy without terms has no entry. */
    async forTenancies(
      tenancyIds: readonly string[],
    ): Promise<Partial<Record<string, RentIncreaseTerms>>> {
      const rows = await inChunks(tenancyIds, (chunk) =>
        db
          .select(columns)
          .from(rentIncreaseTerms)
          .where(inArray(rentIncreaseTerms.tenancyId, chunk)),
      )
      return Object.fromEntries(rows.map((row) => [row.tenancyId, row]))
    },

    /**
     * Sets a tenancy's terms, adding them or replacing the ones there are.
     * Null unless the actor may record on the flat and the tenancy is the
     * flat's.
     */
    async upsert(
      actorId: string,
      propertyId: string,
      tenancyId: string,
      terms: TermsWrite,
      now: Date,
    ): Promise<TermsOutcome | null> {
      const existing = await db
        .select({ id: rentIncreaseTerms.id })
        .from(rentIncreaseTerms)
        .where(eq(rentIncreaseTerms.tenancyId, tenancyId))
      const [written] = await atomically(db, [
        db
          .insert(rentIncreaseTerms)
          .select(
            db
              .select({
                id: sql<string>`${crypto.randomUUID()}`.as('id'),
                tenancyId: tenancies.id,
                reviewMonth: sql<number>`${terms.reviewMonth}`.as(
                  'review_month',
                ),
                firstYear: sql<number>`${terms.firstYear}`.as('first_year'),
                method: sql<string>`${terms.method}`.as('method'),
                percentage: sql<number | null>`${terms.percentage}`.as(
                  'percentage',
                ),
                referenceMonth: sql<string | null>`${terms.referenceMonth}`.as(
                  'reference_month',
                ),
                referenceFigure: sql<
                  number | null
                >`${terms.referenceFigure}`.as('reference_figure'),
                referenceRent: sql<number | null>`${terms.referenceRent}`.as(
                  'reference_rent',
                ),
                createdBy: sql<string>`${actorId}`.as('created_by'),
                createdAt: sql<number>`${now.getTime()}`.as('created_at'),
                updatedAt: sql<number>`${now.getTime()}`.as('updated_at'),
              })
              .from(tenancies)
              .where(
                and(
                  eq(tenancies.id, tenancyId),
                  mayRecordOnTenancy(actorId, propertyId, tenancyId),
                ),
              ),
          )
          .onConflictDoUpdate({
            target: rentIncreaseTerms.tenancyId,
            set: {
              reviewMonth: terms.reviewMonth,
              firstYear: terms.firstYear,
              method: terms.method,
              percentage: terms.percentage,
              referenceMonth: terms.referenceMonth,
              referenceFigure: terms.referenceFigure,
              referenceRent: terms.referenceRent,
              updatedAt: now,
            },
          })
          .returning({ id: rentIncreaseTerms.id }),
      ])
      if (written.length === 0) {
        return null
      }
      return existing.length === 0 ? 'added' : 'edited'
    },

    /**
     * Removes a tenancy's terms. False unless the actor may record on the
     * flat, the tenancy is the flat's and it had terms.
     */
    async remove(
      actorId: string,
      propertyId: string,
      tenancyId: string,
    ): Promise<boolean> {
      const [removed] = await atomically(db, [
        db
          .delete(rentIncreaseTerms)
          .where(
            and(
              eq(rentIncreaseTerms.tenancyId, tenancyId),
              mayRecordOnTenancy(actorId, propertyId, tenancyId),
            ),
          )
          .returning({ id: rentIncreaseTerms.id }),
      ])
      return removed.length > 0
    },
  }
}

export type RentIncreaseTermsRepository = ReturnType<
  typeof rentIncreaseTermsRepository
>
