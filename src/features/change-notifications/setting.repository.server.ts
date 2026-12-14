// The user's change notifications switch (openspec: change-notifications,
// "Turning change notifications on and off"), a column on the account.
import { eq } from 'drizzle-orm'
import { user } from '#/server/db/schema'
import type { Db } from '#/server/platform/db.server'

export function changeNotificationSettingRepository(db: Db) {
  return {
    /** On unless the user turned it off, accounts made before it included. */
    async of(userId: string): Promise<boolean> {
      const row = await db
        .select({ on: user.changeNotifications })
        .from(user)
        .where(eq(user.id, userId))
        .get()
      return row?.on ?? true
    },

    async set(userId: string, on: boolean, now: Date): Promise<void> {
      await db
        .update(user)
        .set({ changeNotifications: on, updatedAt: now })
        .where(eq(user.id, userId))
    },
  }
}

export type ChangeNotificationSettingRepository = ReturnType<
  typeof changeNotificationSettingRepository
>
