// Rent payments of a flat's tenancies (openspec: rent-payments). Each write
// carries the owner check, the tenancy belonging to the flat and, for a new
// payment, the month lying inside the tenancy, in its own statement, so a
// role lost or a tenancy corrected between the read and the write changes
// nothing. The server checks the same rules first to give the reason.
import {
  and,
  asc,
  eq,
  exists,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
} from 'drizzle-orm'
import { lastDayOfMonth, type IsoDate } from '#/lib/dates'
import { rentPayments, tenancies, user } from '#/server/db/schema'
import { personName } from '#/server/db/person-name'
import { mayRecord } from '#/server/db/plan'
import { atomically, type Db } from '#/server/platform/db.server'
import { inChunks } from '#/server/db/chunks'

export interface RentPayment {
  id: string
  tenancyId: string
  /** The rent's month, `YYYY-MM`. */
  month: string
  /** Cents. */
  amount: number
  paidOn: IsoDate
  /** Set when the rent was kept from a deposit (openspec: deposits). */
  depositReturnId: string | null
  /** The display name of the user who recorded it. */
  recordedBy: string | null
}

/** A payment of one of several flats, for this month's rent on the list. */
export interface FlatRentPayment {
  propertyId: string
  tenancyId: string
  month: string
  /** Cents. */
  amount: number
  paidOn: IsoDate
}

export interface NewRentPayment {
  tenancyId: string
  month: string
  amount: number
  paidOn: IsoDate
}

export function rentPaymentRepository(db: Db) {
  /**
   * The actor may record on the flat: an owner within their plan (openspec:
   * plus). The check inside each write.
   */
  const mayRecordOn = (actorId: string, propertyId: unknown) =>
    mayRecord(db, actorId, propertyId)

  return {
    /** The payments of the flat's tenancies, by month, then payment date. */
    async forProperty(propertyId: string): Promise<RentPayment[]> {
      return db
        .select({
          id: rentPayments.id,
          tenancyId: rentPayments.tenancyId,
          month: rentPayments.month,
          amount: rentPayments.amount,
          paidOn: rentPayments.paidOn,
          depositReturnId: rentPayments.depositReturnId,
          recordedBy: personName(),
        })
        .from(rentPayments)
        .innerJoin(tenancies, eq(tenancies.id, rentPayments.tenancyId))
        .innerJoin(user, eq(user.id, rentPayments.createdBy))
        .where(eq(tenancies.propertyId, propertyId))
        .orderBy(
          asc(rentPayments.month),
          asc(rentPayments.paidOn),
          asc(rentPayments.createdAt),
        )
    },

    /**
     * The payments of the flats' tenancies, by month, then payment date, as
     * `forProperty` gives them.
     */
    async forProperties(
      propertyIds: string[],
    ): Promise<(FlatRentPayment & { depositReturnId: string | null })[]> {
      return inChunks(propertyIds, (chunk) =>
        db
          .select({
            propertyId: tenancies.propertyId,
            tenancyId: rentPayments.tenancyId,
            month: rentPayments.month,
            amount: rentPayments.amount,
            paidOn: rentPayments.paidOn,
            depositReturnId: rentPayments.depositReturnId,
          })
          .from(rentPayments)
          .innerJoin(tenancies, eq(tenancies.id, rentPayments.tenancyId))
          .where(inArray(tenancies.propertyId, chunk))
          .orderBy(
            asc(rentPayments.month),
            asc(rentPayments.paidOn),
            asc(rentPayments.createdAt),
          ),
      )
    },

    /**
     * Cents paid for each month of the tenancy that has a payment, if it is
     * the flat's (openspec: tenancies, "Adding a tenant fee").
     */
    async paidByMonth(
      propertyId: string,
      tenancyId: string,
    ): Promise<{ month: string; paid: number }[]> {
      return db
        .select({
          month: rentPayments.month,
          paid: sql<number>`sum(${rentPayments.amount})`.mapWith(Number),
        })
        .from(rentPayments)
        .innerJoin(tenancies, eq(tenancies.id, rentPayments.tenancyId))
        .where(
          and(
            eq(rentPayments.tenancyId, tenancyId),
            eq(tenancies.propertyId, propertyId),
          ),
        )
        .groupBy(rentPayments.month)
    },

    /** The payments of the flats' tenancies for the rent of `month`. */
    async forMonth(
      propertyIds: string[],
      month: string,
    ): Promise<FlatRentPayment[]> {
      if (propertyIds.length === 0) {
        return []
      }
      return db
        .select({
          propertyId: tenancies.propertyId,
          tenancyId: rentPayments.tenancyId,
          month: rentPayments.month,
          amount: rentPayments.amount,
          paidOn: rentPayments.paidOn,
        })
        .from(rentPayments)
        .innerJoin(tenancies, eq(tenancies.id, rentPayments.tenancyId))
        .where(
          and(
            inArray(tenancies.propertyId, propertyIds),
            eq(rentPayments.month, month),
          ),
        )
    },

    /**
     * Records a payment. Null unless the actor owns the flat, the tenancy is
     * the flat's and it runs in the payment's month.
     */
    async record(
      actorId: string,
      propertyId: string,
      payment: NewRentPayment,
      now: Date,
    ): Promise<string | null> {
      const id = crypto.randomUUID()
      const firstDay = `${payment.month}-01`
      const lastDay = lastDayOfMonth(payment.month)
      const [inserted] = await atomically(db, [
        db
          .insert(rentPayments)
          .select(
            db
              .select({
                id: sql<string>`${id}`.as('id'),
                tenancyId: tenancies.id,
                month: sql<string>`${payment.month}`.as('month'),
                amount: sql<number>`${payment.amount}`.as('amount'),
                paidOn: sql<string>`${payment.paidOn}`.as('paid_on'),
                depositReturnId: sql<string | null>`${null}`.as(
                  'deposit_return_id',
                ),
                createdBy: sql<string>`${actorId}`.as('created_by'),
                createdAt: sql<number>`${now.getTime()}`.as('created_at'),
              })
              .from(tenancies)
              .where(
                and(
                  eq(tenancies.id, payment.tenancyId),
                  eq(tenancies.propertyId, propertyId),
                  lte(tenancies.validFrom, lastDay),
                  or(
                    isNull(tenancies.validTo),
                    gte(tenancies.validTo, firstDay),
                  ),
                  mayRecordOn(actorId, propertyId),
                ),
              ),
          )
          .returning({ id: rentPayments.id }),
      ])
      return inserted[0]?.id ?? null
    },

    /** Whether the payment, one of the flat's, was kept from a deposit. */
    async isFromDeposit(
      propertyId: string,
      paymentId: string,
    ): Promise<boolean> {
      const rows = await db
        .select({ one: sql`1` })
        .from(rentPayments)
        .innerJoin(tenancies, eq(tenancies.id, rentPayments.tenancyId))
        .where(
          and(
            eq(rentPayments.id, paymentId),
            eq(tenancies.propertyId, propertyId),
            isNotNull(rentPayments.depositReturnId),
          ),
        )
      return rows.length > 0
    },

    /**
     * Deletes a payment. False unless the actor owns the flat and the
     * payment belongs to one of its tenancies and wasn't kept from a deposit.
     */
    async remove(
      actorId: string,
      propertyId: string,
      paymentId: string,
    ): Promise<boolean> {
      const [removed] = await atomically(db, [
        db
          .delete(rentPayments)
          .where(
            and(
              eq(rentPayments.id, paymentId),
              isNull(rentPayments.depositReturnId),
              exists(
                db
                  .select({ one: sql`1` })
                  .from(tenancies)
                  .where(
                    and(
                      eq(tenancies.id, rentPayments.tenancyId),
                      eq(tenancies.propertyId, propertyId),
                    ),
                  ),
              ),
              mayRecordOn(actorId, propertyId),
            ),
          )
          .returning({ id: rentPayments.id }),
      ])
      return removed.length > 0
    },
  }
}

export type RentPaymentRepository = ReturnType<typeof rentPaymentRepository>
