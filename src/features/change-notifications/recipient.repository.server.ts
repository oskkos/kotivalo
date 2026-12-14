// Who gets a change notification and what it says (openspec:
// change-notifications; design.md, decision 3): one query each, however many
// people have access to the flat.
import { and, asc, desc, eq, gte, isNull, ne } from 'drizzle-orm'
import { personName } from '#/server/db/person-name'
import {
  properties,
  propertyAccess,
  propertyChanges,
  pushSubscriptions,
  user,
} from '#/server/db/schema'
import type { Db } from '#/server/platform/db.server'
import { CHANGE_GROUP_READ } from './limits'

/** A device that gets the change notification, with its user. */
export interface RecipientDevice {
  /** The subscription's id. */
  id: string
  userId: string
  locale: string
  endpoint: string
  p256dh: string
  auth: string
}

/** What the notification says of the change. */
export interface ChangeContext {
  /** The actor's display name; `null` for a deleted account. */
  actorName: string | null
  streetAddress: string
  /** The actor's changes on the flat since `since`, newest first. */
  times: Date[]
}

export function recipientRepository(db: Db) {
  return {
    /**
     * The devices of everyone but the actor who has access to the flat, has
     * not archived it, has change notifications on and a live account. A
     * user's devices come together, newest first, and the users in the
     * order they got access to the flat.
     */
    async recipients(
      propertyId: string,
      actorId: string,
    ): Promise<RecipientDevice[]> {
      return db
        .select({
          id: pushSubscriptions.id,
          userId: user.id,
          locale: user.locale,
          endpoint: pushSubscriptions.endpoint,
          p256dh: pushSubscriptions.p256dh,
          auth: pushSubscriptions.auth,
        })
        .from(propertyAccess)
        .innerJoin(user, eq(user.id, propertyAccess.userId))
        .innerJoin(pushSubscriptions, eq(pushSubscriptions.userId, user.id))
        .where(
          and(
            eq(propertyAccess.propertyId, propertyId),
            ne(propertyAccess.userId, actorId),
            isNull(propertyAccess.archivedAt),
            eq(user.changeNotifications, true),
            isNull(user.deletedAt),
          ),
        )
        .orderBy(
          asc(propertyAccess.createdAt),
          asc(user.id),
          desc(pushSubscriptions.createdAt),
          asc(pushSubscriptions.id),
        )
    },

    /**
     * The actor's name, the flat's address and the actor's latest changes
     * on the flat since `since`, at most `CHANGE_GROUP_READ`; undefined when
     * the flat is gone.
     */
    async context(
      propertyId: string,
      actorId: string,
      since: Date,
    ): Promise<ChangeContext | undefined> {
      const rows = await db
        .select({
          actorName: personName(),
          streetAddress: properties.streetAddress,
          createdAt: propertyChanges.createdAt,
        })
        .from(properties)
        .leftJoin(user, eq(user.id, actorId))
        .leftJoin(
          propertyChanges,
          and(
            eq(propertyChanges.propertyId, properties.id),
            eq(propertyChanges.actorId, actorId),
            gte(propertyChanges.createdAt, since),
          ),
        )
        .where(eq(properties.id, propertyId))
        .orderBy(desc(propertyChanges.createdAt))
        .limit(CHANGE_GROUP_READ)
      if (rows.length === 0) {
        return undefined
      }
      const [first] = rows
      return {
        actorName: first.actorName,
        streetAddress: first.streetAddress,
        times: rows.flatMap((row) => (row.createdAt ? [row.createdAt] : [])),
      }
    },
  }
}

export type RecipientRepository = ReturnType<typeof recipientRepository>
