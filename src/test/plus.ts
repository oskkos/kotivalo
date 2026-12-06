// Kotivalo Plus for Workers tests, straight into the test database.
import { env } from 'cloudflare:workers'

/** Gives the user Plus, as an operator does by hand. */
export async function grantPlus(userId: string): Promise<void> {
  await env.DB.prepare(
    "INSERT OR REPLACE INTO plus_subscriptions (user_id, source, granted_at) VALUES (?, 'manual', ?)",
  )
    .bind(userId, Date.UTC(2026, 10, 19))
    .run()
}

/** Takes the user's Plus away. */
export async function removePlus(userId: string): Promise<void> {
  await env.DB.prepare('DELETE FROM plus_subscriptions WHERE user_id = ?')
    .bind(userId)
    .run()
}
