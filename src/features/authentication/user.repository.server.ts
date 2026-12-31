// The account's own details that the app changes itself; Better Auth owns
// the rest of the user table (openspec: authentication).
import { and, eq, gte, inArray, lt, ne, or } from 'drizzle-orm'
import { TERMS_VERSION } from '#/features/privacy/version'
import { ENTRIES } from '#/features/whats-new/entries'
import type { ColorScheme } from '#/lib/color-scheme'
import type { Locale } from '#/paraglide/runtime.js'
import {
  account,
  propertyAccess,
  plusBilling,
  plusSubscriptions,
  propertyInvitations,
  pushSubscriptions,
  sentReminders,
  session,
  user,
  verification,
} from '#/server/db/schema'
import type { Db, Statement } from '#/server/platform/db.server'

/** The account's own details, for the data export. */
export interface AccountDetails {
  name: string
  email: string
  locale: string
  colorScheme: string
  createdAt: Date
  termsVersion: number | null
  termsAcceptedAt: Date | null
  whatsNewSeen: string | null
}

/**
 * Rows whose text starts with `prefix`, which ends in `:`. A range, not
 * `LIKE`: D1 refuses a `LIKE` pattern over 50 bytes, and this prefix holds a
 * user's UUID. `;` is the character after `:`.
 */
function startsWith(column: typeof verification.identifier, prefix: string) {
  return and(gte(column, prefix), lt(column, `${prefix.slice(0, -1)};`))
}

export function userRepository(db: Db) {
  return {
    async accountFor(userId: string): Promise<AccountDetails | undefined> {
      return db
        .select({
          name: user.name,
          email: user.email,
          locale: user.locale,
          colorScheme: user.colorScheme,
          createdAt: user.createdAt,
          termsVersion: user.termsVersion,
          termsAcceptedAt: user.termsAcceptedAt,
          whatsNewSeen: user.whatsNewSeen,
        })
        .from(user)
        .where(eq(user.id, userId))
        .get()
    },

    /**
     * The writes that erase an account but keep its row, because other
     * people's records refer to it (openspec: account-deletion). Run them
     * with `atomically()`, after the writes of the flats that go with it:
     * - removes the user's access, the invitations they sent and those sent
     *   to their address, their codes, sessions, `account` rows and the
     *   record of reminders sent to them
     * - empties the name, replaces the address with one that can't receive
     *   mail, clears the picture, the verified mark and the seen entry of
     *   what is new, and sets `deleted_at`
     * Ownership periods and what the user recorded stay.
     */
    anonymiseStatements(
      userId: string,
      email: string,
      now: Date,
      codeIdentifiers: string[],
      newEmailCodePrefix: string,
    ): Statement[] {
      return [
        db.delete(propertyAccess).where(eq(propertyAccess.userId, userId)),
        db
          .delete(propertyInvitations)
          .where(
            or(
              eq(propertyInvitations.invitedBy, userId),
              eq(propertyInvitations.email, email.toLowerCase()),
            ),
          ),
        db
          .delete(verification)
          .where(inArray(verification.identifier, codeIdentifiers)),
        // Codes sent to new addresses hold an address that isn't the user's.
        db
          .delete(verification)
          .where(startsWith(verification.identifier, newEmailCodePrefix)),
        db.delete(session).where(eq(session.userId, userId)),
        // The `user` row stays, so the cascade never ends Plus.
        db
          .delete(plusSubscriptions)
          .where(eq(plusSubscriptions.userId, userId)),
        // The customer stays at the payment provider (its receipts are
        // bookkeeping); only the ids stored here go.
        db.delete(plusBilling).where(eq(plusBilling.userId, userId)),
        db.delete(account).where(eq(account.userId, userId)),
        // The `user` row stays, so the cascade never removes the record of
        // reminders sent to them.
        db.delete(sentReminders).where(eq(sentReminders.userId, userId)),
        // Nor the devices that would get their notifications.
        db
          .delete(pushSubscriptions)
          .where(eq(pushSubscriptions.userId, userId)),
        db
          .update(user)
          .set({
            name: '',
            email: `deleted-${userId}@deleted.invalid`,
            image: null,
            emailVerified: false,
            whatsNewSeen: null,
            deletedAt: now,
            updatedAt: now,
          })
          .where(eq(user.id, userId)),
      ]
    },

    /**
     * The writes that follow a changed address, for `atomically()`: ends the
     * user's sessions but `keptSessionId` (the one it was changed in) and
     * removes the codes of the old address and the ones sent to new
     * addresses, which hold an address that isn't the user's.
     */
    afterEmailChangeStatements(
      userId: string,
      keptSessionId: string,
      codeIdentifiers: string[],
      newEmailCodePrefix: string,
    ): Statement[] {
      return [
        db
          .delete(session)
          .where(
            and(eq(session.userId, userId), ne(session.id, keptSessionId)),
          ),
        db
          .delete(verification)
          .where(inArray(verification.identifier, codeIdentifiers)),
        db
          .delete(verification)
          .where(startsWith(verification.identifier, newEmailCodePrefix)),
      ]
    },

    /**
     * The first name, saved on the welcome page, is also accepting the
     * current terms of use, so both are written in one `UPDATE`, with the
     * newest entry of what is new as seen: a new user has nothing new. It
     * writes only while the stored name is still empty; `false` when it
     * wasn't, and nothing was written.
     */
    async setFirstName(
      userId: string,
      name: string,
      now: Date,
    ): Promise<boolean> {
      const rows = await db
        .update(user)
        .set({
          name,
          termsVersion: TERMS_VERSION,
          termsAcceptedAt: now,
          whatsNewSeen: ENTRIES[0].id,
          updatedAt: now,
        })
        .where(and(eq(user.id, userId), eq(user.name, '')))
        .returning({ id: user.id })
      return rows.length > 0
    },

    /** Changes a name; the terms stay as they were. */
    async setName(userId: string, name: string, now: Date): Promise<void> {
      await db
        .update(user)
        .set({ name, updatedAt: now })
        .where(eq(user.id, userId))
    },

    /** Records that the user accepted a version of the terms of use. */
    async acceptTerms(
      userId: string,
      version: number,
      now: Date,
    ): Promise<void> {
      await db
        .update(user)
        .set({ termsVersion: version, termsAcceptedAt: now, updatedAt: now })
        .where(eq(user.id, userId))
    },

    /** Stores the newest entry of what is new the user has seen. */
    async setWhatsNewSeen(
      userId: string,
      id: string,
      now: Date,
    ): Promise<void> {
      await db
        .update(user)
        .set({ whatsNewSeen: id, updatedAt: now })
        .where(eq(user.id, userId))
    },

    async setLocale(userId: string, locale: Locale, now: Date): Promise<void> {
      await db
        .update(user)
        .set({ locale, updatedAt: now })
        .where(eq(user.id, userId))
    },

    async setColorScheme(
      userId: string,
      colorScheme: ColorScheme,
      now: Date,
    ): Promise<void> {
      await db
        .update(user)
        .set({ colorScheme, updatedAt: now })
        .where(eq(user.id, userId))
    },
  }
}

export type UserRepository = ReturnType<typeof userRepository>
