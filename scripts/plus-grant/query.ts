// The statement of `pnpm plus:grant`. SQLite's own SQL is fine here: it runs
// only against D1.

/**
 * Grants Plus until `expiresAt` to the account with the address, or moves the
 * end of Plus granted by hand; a paid subscription stays. A user who pays
 * can also have a grant without an end, which stays too: with an end, the
 * cleanup would take Plus from them. The statuses are those of `givesPlus()`
 * (features/plus-subscription/state.ts). It returns the stored end, and no
 * row when it changed nothing. `email` comes from `parseArguments()`, which
 * lets no quote through.
 */
export function grantSql(email: string, now: Date, expiresAt: Date): string {
  if (email.includes("'")) {
    throw new Error('The address must not have a quote')
  }
  return `INSERT INTO plus_subscriptions (user_id, source, granted_at, expires_at)
SELECT id, 'manual', ${String(now.getTime())}, ${String(expiresAt.getTime())}
FROM user WHERE email = '${email}'
AND NOT EXISTS (
  SELECT 1 FROM plus_billing
  WHERE plus_billing.user_id = user.id
  AND plus_billing.status IN ('active', 'trialing', 'past_due')
)
ON CONFLICT (user_id) DO UPDATE SET expires_at = excluded.expires_at
WHERE plus_subscriptions.source = 'manual'
RETURNING expires_at`
}
