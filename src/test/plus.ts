// Kotivalo Plus for Workers tests, straight into the test database.
import { env } from 'cloudflare:workers'

/** Gives the user Plus, as an operator does by hand; without an end unless given. */
export async function grantPlus(
  userId: string,
  expiresAt?: Date,
): Promise<void> {
  await env.DB.prepare(
    "INSERT OR REPLACE INTO plus_subscriptions (user_id, source, granted_at, expires_at) VALUES (?, 'manual', ?, ?)",
  )
    .bind(userId, Date.UTC(2026, 10, 19), expiresAt?.getTime() ?? null)
    .run()
}

/** Takes the user's Plus away. */
export async function removePlus(userId: string): Promise<void> {
  await env.DB.prepare('DELETE FROM plus_subscriptions WHERE user_id = ?')
    .bind(userId)
    .run()
}
