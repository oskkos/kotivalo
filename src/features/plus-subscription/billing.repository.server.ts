// The payment side of Kotivalo Plus: one `plus_billing` row per user who has
// started a purchase (openspec: plus-subscription). `plus_subscriptions`
// stays the one answer to "has Plus"; a sync writes both in one batch, so a
// reader of Plus never learns about the statuses (design decisions 4 and 5).
import {
  and,
  eq,
  exists,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  or,
  sql,
} from 'drizzle-orm'
import { plusBilling, plusSubscriptions } from '#/server/db/schema'
import type { ProviderSubscription } from '#/server/billing/billing'
import { atomicBatch, type Db } from '#/server/platform/db.server'
import { givesPlus } from './state'

export type PlusBillingRow = typeof plusBilling.$inferSelect

/** A claim to send the order confirmation this old was left unfinished. */
export const CONFIRMATION_CLAIM_MS = 5 * 60 * 1000

/**
 * One reading of a customer's subscriptions at the provider: what it said, and
 * the time the reading started. An older reading never replaces a newer one.
 */
export interface Reading {
  /** The subscription to store, or undefined when the customer has none. */
  subscription: ProviderSubscription | undefined
  startedAt: Date
}

export function billingRepository(db: Db) {
  return {
    async findByUser(userId: string): Promise<PlusBillingRow | undefined> {
      return db
        .select()
        .from(plusBilling)
        .where(eq(plusBilling.userId, userId))
        .get()
    },

    async findByCustomer(
      customerId: string,
    ): Promise<PlusBillingRow | undefined> {
      return db
        .select()
        .from(plusBilling)
        .where(eq(plusBilling.customerId, customerId))
        .get()
    },

    /**
     * Stores the user's customer and returns the row. The first customer
     * stored wins, so a user has one however many times they start.
     */
    async storeCustomer(
      userId: string,
      customerId: string,
    ): Promise<PlusBillingRow> {
      await db
        .insert(plusBilling)
        .values({ userId, customerId })
        .onConflictDoNothing()
      const row = await this.findByUser(userId)
      if (!row) {
        throw new Error('The customer was not stored')
      }
      return row
    },

    /**
     * Saves a reading and the Plus it gives, in one batch: the billing row
     * only where the stored reading is older, then (guarded by that having
     * applied) the Plus row, or its removal where it came from the provider.
     * Plus granted by hand is never removed, but a paid subscription replaces
     * a grant with an end, so that its end doesn't take paid Plus away.
     * Returns whether the reading was newer.
     */
    async sync(userId: string, reading: Reading, now: Date): Promise<boolean> {
      const { subscription, startedAt } = reading
      const newer = and(
        eq(plusBilling.userId, userId),
        or(isNull(plusBilling.syncedAt), lt(plusBilling.syncedAt, startedAt)),
      )
      const update = db
        .update(plusBilling)
        .set(
          subscription
            ? {
                // A new subscription starts its own withdrawal period.
                withdrawnAt: sql`case when coalesce(${plusBilling.subscriptionId}, '') <> ${subscription.id} then null else ${plusBilling.withdrawnAt} end`,
                refundedAt: sql`case when coalesce(${plusBilling.subscriptionId}, '') <> ${subscription.id} then null else ${plusBilling.refundedAt} end`,
                subscriptionId: subscription.id,
                status: subscription.status,
                interval: subscription.interval,
                amount: subscription.amount,
                startedAt: subscription.startedAt,
                periodEnd: subscription.periodEnd,
                endsAt: subscription.endsAt,
                syncedAt: startedAt,
              }
            : { syncedAt: startedAt },
        )
        .where(newer)
        .returning({ userId: plusBilling.userId })
      const savedReading = db
        .select({ one: sql`1` })
        .from(plusBilling)
        .where(
          and(
            eq(plusBilling.userId, userId),
            eq(plusBilling.syncedAt, startedAt),
          ),
        )
      const plusWrite =
        subscription && givesPlus(subscription.status)
          ? db
              .insert(plusSubscriptions)
              .select(
                db
                  .select({
                    userId: plusBilling.userId,
                    source: sql<'stripe'>`'stripe'`.as('source'),
                    grantedAt: sql<number>`${now.getTime()}`.as('granted_at'),
                    expiresAt: sql<null>`null`.as('expires_at'),
                  })
                  .from(plusBilling)
                  .where(
                    and(
                      eq(plusBilling.userId, userId),
                      eq(plusBilling.syncedAt, startedAt),
                    ),
                  ),
              )
              .onConflictDoUpdate({
                target: plusSubscriptions.userId,
                set: { source: 'stripe', grantedAt: now, expiresAt: null },
                setWhere: isNotNull(plusSubscriptions.expiresAt),
              })
          : db
              .delete(plusSubscriptions)
              .where(
                and(
                  eq(plusSubscriptions.userId, userId),
                  eq(plusSubscriptions.source, 'stripe'),
                  exists(savedReading),
                ),
              )
      const outcome = await atomicBatch(db, [update, plusWrite])
      return outcome.applied(update)
    },

    /**
     * Records the withdrawal notice with its time, only once for the
     * subscription. Returns whether this call recorded it.
     */
    async claimWithdrawal(
      userId: string,
      subscriptionId: string,
      now: Date,
    ): Promise<boolean> {
      const rows = await db
        .update(plusBilling)
        .set({ withdrawnAt: now })
        .where(
          and(
            eq(plusBilling.userId, userId),
            eq(plusBilling.subscriptionId, subscriptionId),
            isNull(plusBilling.withdrawnAt),
          ),
        )
        .returning({ userId: plusBilling.userId })
      return rows.length > 0
    },

    /** Records that the refund of a withdrawn subscription went through. */
    async markRefunded(
      userId: string,
      subscriptionId: string,
      now: Date,
    ): Promise<void> {
      await db
        .update(plusBilling)
        .set({ refundedAt: now })
        .where(
          and(
            eq(plusBilling.userId, userId),
            eq(plusBilling.subscriptionId, subscriptionId),
            isNull(plusBilling.refundedAt),
          ),
        )
    },

    /**
     * A refund that failed after it was accepted: the withdrawn purchase no
     * longer counts as refunded. Its notice stays.
     */
    async markRefundFailed(subscriptionId: string): Promise<void> {
      await db
        .update(plusBilling)
        .set({ refundedAt: null })
        .where(
          and(
            eq(plusBilling.subscriptionId, subscriptionId),
            isNotNull(plusBilling.withdrawnAt),
          ),
        )
    },

    /**
     * Claims the order confirmation of a subscription: true for the one call
     * that may send it (design decision 8). A claim left unfinished for
     * `CONFIRMATION_CLAIM_MS` can be taken over.
     */
    async claimConfirmation(
      userId: string,
      subscriptionId: string,
      now: Date,
    ): Promise<boolean> {
      const rows = await db
        .update(plusBilling)
        .set({
          confirmedSubscriptionId: subscriptionId,
          confirmationClaimedAt: now,
        })
        .where(
          and(
            eq(plusBilling.userId, userId),
            or(
              isNull(plusBilling.confirmedSubscriptionId),
              ne(plusBilling.confirmedSubscriptionId, subscriptionId),
              lte(
                plusBilling.confirmationClaimedAt,
                new Date(now.getTime() - CONFIRMATION_CLAIM_MS),
              ),
            ),
          ),
        )
        .returning({ userId: plusBilling.userId })
      return rows.length > 0
    },

    /** Records that the claimed confirmation was sent. */
    async markConfirmed(userId: string, subscriptionId: string): Promise<void> {
      await db
        .update(plusBilling)
        .set({ confirmationClaimedAt: null })
        .where(
          and(
            eq(plusBilling.userId, userId),
            eq(plusBilling.confirmedSubscriptionId, subscriptionId),
          ),
        )
    },

    /**
     * Gives the claim made at `claimedAt` back when sending failed, so the
     * next delivery sends. A claim taken over since stays.
     */
    async releaseConfirmation(
      userId: string,
      subscriptionId: string,
      claimedAt: Date,
    ): Promise<void> {
      await db
        .update(plusBilling)
        .set({ confirmedSubscriptionId: null, confirmationClaimedAt: null })
        .where(
          and(
            eq(plusBilling.userId, userId),
            eq(plusBilling.confirmedSubscriptionId, subscriptionId),
            eq(plusBilling.confirmationClaimedAt, claimedAt),
          ),
        )
    },
  }
}

export type BillingRepository = ReturnType<typeof billingRepository>
