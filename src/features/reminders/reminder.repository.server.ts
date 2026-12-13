// The reminders' data: who may get them, the record of those sent and the
// user's switch (openspec: reminders).
import { and, eq, exists, isNull, lte, sql } from 'drizzle-orm'
import type { IsoDate } from '#/lib/dates'
import { covered } from '#/server/db/plan'
import {
  propertyAccess,
  pushSubscriptions,
  sentReminders,
  user,
} from '#/server/db/schema'
import type { Db, Statement } from '#/server/platform/db.server'
import type { ReminderChannel, ReminderKind } from '#/server/db/schema'
import type { Recipient, SentReminder } from './due'

export type { Recipient, SentReminder }

/** A reminder sent for the first time, to record. */
export interface FirstSend {
  propertyId: string
  kind: ReminderKind
  subject: string
  on: IsoDate
}

/** A reminder sent again, to record. */
export interface Repeat {
  kind: ReminderKind
  subject: string
  on: IsoDate
}

export function reminderRepository(db: Db) {
  return {
    /**
     * The access rows of flats that Plus covers, for accounts that aren't
     * deleted and have the channel on (the email switch, or a push
     * subscription), in one query. `onlyUserId` limits it
     * to one account (the test hook). Who of them gets which reminder is
     * decided by `remindersDue`.
     */
    async recipients(
      channel: ReminderChannel,
      onlyUserId?: string,
    ): Promise<Recipient[]> {
      const rows = await db
        .select({
          userId: propertyAccess.userId,
          propertyId: propertyAccess.propertyId,
          role: propertyAccess.role,
          recording: sql<number>`${propertyAccess.recordingGrantedAt} is not null`,
          archived: sql<number>`${propertyAccess.archivedAt} is not null`,
          locale: user.locale,
          email: user.email,
        })
        .from(propertyAccess)
        .innerJoin(user, eq(user.id, propertyAccess.userId))
        .where(
          and(
            isNull(user.deletedAt),
            channel === 'email'
              ? eq(user.reminderEmails, true)
              : exists(
                  db
                    .select({ one: sql`1` })
                    .from(pushSubscriptions)
                    .where(eq(pushSubscriptions.userId, user.id)),
                ),
            covered(db, sql`${propertyAccess.propertyId}`),
            onlyUserId === undefined
              ? undefined
              : eq(propertyAccess.userId, onlyUserId),
          ),
        )
      return rows.map((row) => ({
        ...row,
        recording: Boolean(row.recording),
        archived: Boolean(row.archived),
      }))
    },

    /**
     * The records of the given users. The table holds at most 60 days of
     * sends, so it is read whole and filtered here rather than with a list
     * of ids that D1 would cap at 100 bound values.
     */
    async sentFor(
      channel: ReminderChannel,
      userIds: readonly string[],
      onlyUserId?: string,
    ): Promise<SentReminder[]> {
      const wanted = new Set(userIds)
      const rows = await db
        .select({
          userId: sentReminders.userId,
          kind: sentReminders.kind,
          subject: sentReminders.subject,
          firstSentOn: sentReminders.firstSentOn,
          repeatedOn: sentReminders.repeatedOn,
        })
        .from(sentReminders)
        .where(
          and(
            eq(sentReminders.channel, channel),
            onlyUserId === undefined
              ? undefined
              : eq(sentReminders.userId, onlyUserId),
          ),
        )
      return rows.filter((row) => wanted.has(row.userId))
    },

    /** The writes that record a user's send on a channel, for `atomically()`. */
    recordStatements(
      channel: ReminderChannel,
      userId: string,
      firsts: readonly FirstSend[],
      repeats: readonly Repeat[],
    ): Statement[] {
      return [
        ...firsts.map((first) =>
          db.insert(sentReminders).values({
            userId,
            channel,
            propertyId: first.propertyId,
            kind: first.kind,
            subject: first.subject,
            firstSentOn: first.on,
          }),
        ),
        ...repeats.map((repeat) =>
          db
            .update(sentReminders)
            .set({ repeatedOn: repeat.on })
            .where(
              and(
                eq(sentReminders.userId, userId),
                eq(sentReminders.channel, channel),
                eq(sentReminders.kind, repeat.kind),
                eq(sentReminders.subject, repeat.subject),
              ),
            ),
        ),
      ]
    },

    /**
     * Deletes a channel's records first sent on `cutoff` or before; only those of
     * `onlyUserId` when it is given (the test hook).
     */
    async deleteOlderThan(
      channel: ReminderChannel,
      cutoff: IsoDate,
      onlyUserId?: string,
    ): Promise<void> {
      await db
        .delete(sentReminders)
        .where(
          and(
            eq(sentReminders.channel, channel),
            lte(sentReminders.firstSentOn, cutoff),
            onlyUserId === undefined
              ? undefined
              : eq(sentReminders.userId, onlyUserId),
          ),
        )
    },

    async setReminderEmails(userId: string, on: boolean, now: Date) {
      await db
        .update(user)
        .set({ reminderEmails: on, updatedAt: now })
        .where(eq(user.id, userId))
    },

    async reminderEmailsOf(userId: string): Promise<boolean> {
      const row = await db
        .select({ on: user.reminderEmails })
        .from(user)
        .where(eq(user.id, userId))
        .get()
      return row?.on ?? true
    },

    /** Some flat the user has access to is covered by Plus (for the account page). */
    async hasCoveredFlat(userId: string): Promise<boolean> {
      const row = await db
        .select({ one: sql<number>`1` })
        .from(propertyAccess)
        .where(
          and(
            eq(propertyAccess.userId, userId),
            covered(db, sql`${propertyAccess.propertyId}`),
          ),
        )
        .limit(1)
        .get()
      return row !== undefined
    },
  }
}

export type ReminderRepository = ReturnType<typeof reminderRepository>
