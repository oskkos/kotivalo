// The account's own details that the app changes itself; Better Auth owns
// the rest of the user table (openspec: authentication).
import { eq } from 'drizzle-orm'
import type { ColorScheme } from '#/lib/color-scheme'
import type { Locale } from '#/paraglide/runtime.js'
import { user } from '#/server/db/schema'
import type { Db } from '#/server/platform/db.server'

/** The account's own details, for the data export. */
export interface AccountDetails {
  name: string
  email: string
  locale: string
  colorScheme: string
  createdAt: Date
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
        })
        .from(user)
        .where(eq(user.id, userId))
        .get()
    },

    async setName(userId: string, name: string, now: Date): Promise<void> {
      await db
        .update(user)
        .set({ name, updatedAt: now })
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
