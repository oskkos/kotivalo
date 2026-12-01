// What the daily cleanup deletes (openspec: privacy, "Sign-in data is kept
// only as long as it is needed"). A pure plan: the statements for a given
// moment, run by platform/scheduled.server.ts. Each returns the keys of the
// rows it deleted, so the caller can count them.
import { lte } from 'drizzle-orm'
import { LONGEST_LIMIT_WINDOW_SECONDS } from '#/server/platform/limits.server'
import type { Db } from '#/server/platform/db.server'
import { propertyInvitations, rateLimit, session, verification } from './schema'

/** The deleted rows' counts, by kind. */
export interface CleanupCounts {
  limits: number
  sessions: number
  codes: number
  invitations: number
}

/**
 * The four deletes, in the order of `CleanupCounts`:
 * - limit counters whose window started more than the longest window ago
 * - sessions, sign-in and deletion codes, and sharing invitations whose
 *   `expires_at` has passed
 *
 * Nothing that is still valid is deleted.
 */
export function cleanupStatements(db: Db, now: Date) {
  const windowStart = new Date(
    now.getTime() - LONGEST_LIMIT_WINDOW_SECONDS * 1000,
  )
  return [
    db
      .delete(rateLimit)
      .where(lte(rateLimit.windowStart, windowStart))
      .returning({ key: rateLimit.key }),
    db
      .delete(session)
      .where(lte(session.expiresAt, now))
      .returning({ id: session.id }),
    db
      .delete(verification)
      .where(lte(verification.expiresAt, now))
      .returning({ id: verification.id }),
    db
      .delete(propertyInvitations)
      .where(lte(propertyInvitations.expiresAt, now))
      .returning({ id: propertyInvitations.id }),
  ] as const
}

export function countsOf(
  results: readonly [
    readonly unknown[],
    readonly unknown[],
    readonly unknown[],
    readonly unknown[],
  ],
): CleanupCounts {
  const [limits, sessions, codes, invitations] = results
  return {
    limits: limits.length,
    sessions: sessions.length,
    codes: codes.length,
    invitations: invitations.length,
  }
}
