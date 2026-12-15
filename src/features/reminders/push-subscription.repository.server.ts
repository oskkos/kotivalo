// The browsers' Web Push subscriptions (openspec: reminders, "Turning push
// reminders on for a device"). An endpoint is unique: saving one that another
// account has moves it, and a user keeps at most `MAX_PUSH_DEVICES`.
import { and, desc, eq, inArray, ne, notInArray, or } from 'drizzle-orm'
import { pushSubscriptions } from '#/server/db/schema'
import type { Db, Statement } from '#/server/platform/db.server'
import { MAX_PUSH_DEVICES } from './limits'

/** What a push service needs to deliver to one browser. */
export interface PushSubscriptionRow {
  id: string
  userId: string
  endpoint: string
  p256dh: string
  auth: string
}

/** A subscription as the browser gives it (`PushSubscription.toJSON()`). */
export interface NewPushSubscription {
  endpoint: string
  p256dh: string
  auth: string
}

export function pushSubscriptionRepository(db: Db) {
  return {
    /**
     * The writes that store a subscription for a user, for `atomicBatch()`:
     * an upsert on the endpoint and the delete of everything beyond the
     * user's newest `MAX_PUSH_DEVICES`. The upsert moves an endpoint from
     * another account only when the keys match, which only the browser
     * holding the subscription knows; read whether it applied from the
     * first statement.
     */
    saveStatements(
      userId: string,
      subscription: NewPushSubscription,
      now: Date,
    ): [Statement, Statement] {
      const values = {
        userId,
        endpoint: subscription.endpoint,
        p256dh: subscription.p256dh,
        auth: subscription.auth,
        createdAt: now,
      }
      return [
        db
          .insert(pushSubscriptions)
          .values(values)
          .onConflictDoUpdate({
            target: pushSubscriptions.endpoint,
            set: {
              userId,
              p256dh: values.p256dh,
              auth: values.auth,
              createdAt: now,
            },
            setWhere: or(
              eq(pushSubscriptions.userId, userId),
              and(
                eq(pushSubscriptions.p256dh, values.p256dh),
                eq(pushSubscriptions.auth, values.auth),
              ),
            ),
          })
          .returning({ id: pushSubscriptions.id }),
        db
          .delete(pushSubscriptions)
          .where(
            and(
              eq(pushSubscriptions.userId, userId),
              notInArray(
                pushSubscriptions.id,
                db
                  .select({ id: pushSubscriptions.id })
                  .from(pushSubscriptions)
                  .where(eq(pushSubscriptions.userId, userId))
                  .orderBy(desc(pushSubscriptions.createdAt))
                  .limit(MAX_PUSH_DEVICES),
              ),
            ),
          ),
      ]
    },

    /** Removes a user's subscription; whether it was theirs and existed. */
    async remove(userId: string, endpoint: string): Promise<boolean> {
      const rows = await db
        .delete(pushSubscriptions)
        .where(
          and(
            eq(pushSubscriptions.userId, userId),
            eq(pushSubscriptions.endpoint, endpoint),
          ),
        )
        .returning({ id: pushSubscriptions.id })
      return rows.length > 0
    },

    /**
     * The write that removes a user's subscriptions but the one at
     * `keptEndpoint` (this browser's), for `atomically()`. Without an
     * endpoint they all go.
     */
    removeOthersStatement(userId: string, keptEndpoint?: string): Statement {
      return db
        .delete(pushSubscriptions)
        .where(
          and(
            eq(pushSubscriptions.userId, userId),
            keptEndpoint === undefined
              ? undefined
              : ne(pushSubscriptions.endpoint, keptEndpoint),
          ),
        )
    },

    /** The account an endpoint is stored for, if any. */
    async ownerOf(endpoint: string): Promise<string | undefined> {
      const row = await db
        .select({ userId: pushSubscriptions.userId })
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.endpoint, endpoint))
        .get()
      return row?.userId
    },

    /**
     * Removes the subscription if it belongs to someone but `userId` (a
     * device another account signs in on) and the keys match, so only the
     * browser that holds it can have it removed; whether it did.
     */
    async removeOfOthers(
      userId: string,
      subscription: NewPushSubscription,
    ): Promise<boolean> {
      const rows = await db
        .delete(pushSubscriptions)
        .where(
          and(
            eq(pushSubscriptions.endpoint, subscription.endpoint),
            ne(pushSubscriptions.userId, userId),
            eq(pushSubscriptions.p256dh, subscription.p256dh),
            eq(pushSubscriptions.auth, subscription.auth),
          ),
        )
        .returning({ id: pushSubscriptions.id })
      return rows.length > 0
    },

    /**
     * The subscriptions of the given users, newest first. The table is small
     * (5 a user), so it is read whole and filtered here, since D1 caps the
     * bound values of a list of ids.
     */
    async forUsers(userIds: readonly string[]): Promise<PushSubscriptionRow[]> {
      const wanted = new Set(userIds)
      const rows = await db
        .select()
        .from(pushSubscriptions)
        .orderBy(desc(pushSubscriptions.createdAt))
      return rows
        .filter((row) => wanted.has(row.userId))
        .map(({ id, userId, endpoint, p256dh, auth }) => ({
          id,
          userId,
          endpoint,
          p256dh,
          auth,
        }))
    },

    /** Deletes subscriptions a push service reported gone, in one statement. */
    async deleteGone(ids: readonly string[]): Promise<void> {
      if (ids.length === 0) {
        return
      }
      await db
        .delete(pushSubscriptions)
        .where(inArray(pushSubscriptions.id, [...ids]))
    },

    /** A user's devices for the data export: the push service's host and the date. */
    async listForExport(
      userId: string,
    ): Promise<{ host: string; createdAt: Date }[]> {
      const rows = await db
        .select({
          endpoint: pushSubscriptions.endpoint,
          createdAt: pushSubscriptions.createdAt,
        })
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.userId, userId))
        .orderBy(pushSubscriptions.createdAt)
      return rows.map((row) => ({
        host: new URL(row.endpoint).host,
        createdAt: row.createdAt,
      }))
    },
  }
}

export type PushSubscriptionRepository = ReturnType<
  typeof pushSubscriptionRepository
>
