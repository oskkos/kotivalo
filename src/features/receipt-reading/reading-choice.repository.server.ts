// Whether a user's receipts are read (openspec: receipt-reading, "Choosing
// whether receipts are read"): a column on the account, on by default.
import { and, eq, ne } from 'drizzle-orm'
import { user } from '#/server/db/schema'
import type { Db } from '#/server/platform/db.server'

export type ReadingChoiceRepository = ReturnType<typeof readingChoiceRepository>

export function readingChoiceRepository(db: Db) {
  return {
    async isOn(userId: string): Promise<boolean> {
      const row = await db
        .select({ on: user.receiptReading })
        .from(user)
        .where(eq(user.id, userId))
        .get()
      return row?.on ?? true
    },

    /** Stores the choice; answers whether it was a change. */
    async set(userId: string, on: boolean, now: Date): Promise<boolean> {
      const changed = await db
        .update(user)
        .set({ receiptReading: on, updatedAt: now })
        .where(and(eq(user.id, userId), ne(user.receiptReading, on)))
        .returning({ id: user.id })
      return changed.length > 0
    },
  }
}
