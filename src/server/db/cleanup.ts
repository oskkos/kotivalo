// What the daily cleanup deletes (openspec: privacy, "Sign-in data is kept
// only as long as it is needed"). A pure plan: the statements for a given
// moment, run by platform/scheduled.server.ts. Each returns the keys of the
// rows it deleted, so the caller can count them.
import { and, eq, lte } from 'drizzle-orm'
import { CHANGE_HISTORY_DAYS } from '#/lib/change-history'
import type { Db } from '#/server/platform/db.server'
import {
  plusSubscriptions,
  propertyChanges,
  propertyInvitations,
  rateLimit,
  session,
  verification,
} from './schema'

/**
 * The longest window any limit in the app uses. The cleanup deletes a
 * counter once this long has passed since its window started, because a
 * counter doesn't store its own window. A test
 * (platform/limits.server.test.ts) checks every limit rule against it, so a
 * longer limit can't be cut short.
 */
export const LONGEST_LIMIT_WINDOW_SECONDS = 24 * 60 * 60

/** The deleted rows' counts, by kind. */
export interface CleanupCounts {
  limits: number
  sessions: number
  codes: number
  invitations: number
  changes: number
  plus: number
}

/**
 * The six deletes, in the order of `CleanupCounts`:
 * - limit counters whose window started more than the longest window ago
 * - sessions, sign-in and deletion codes, and sharing invitations whose
 *   `expires_at` has passed
 * - a flat's changes recorded more than `CHANGE_HISTORY_DAYS` days ago
 * - Plus granted by hand whose end has passed (openspec: plus, "Plus granted
 *   for a limited time")
 *
 * Nothing that is still valid is deleted.
 */
export function cleanupStatements(db: Db, now: Date) {
  const windowStart = new Date(
    now.getTime() - LONGEST_LIMIT_WINDOW_SECONDS * 1000,
  )
  const changesBefore = new Date(
    now.getTime() - CHANGE_HISTORY_DAYS * 24 * 60 * 60 * 1000,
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
    db
      .delete(propertyChanges)
      .where(lte(propertyChanges.createdAt, changesBefore))
      .returning({ id: propertyChanges.id }),
    db
      .delete(plusSubscriptions)
      .where(
        and(
          eq(plusSubscriptions.source, 'manual'),
          lte(plusSubscriptions.expiresAt, now),
        ),
      )
      .returning({ id: plusSubscriptions.userId }),
  ] as const
}

export function countsOf(
  results: readonly [
    readonly unknown[],
    readonly unknown[],
    readonly unknown[],
    readonly unknown[],
    readonly unknown[],
    readonly unknown[],
  ],
): CleanupCounts {
  const [limits, sessions, codes, invitations, changes, plus] = results
  return {
    limits: limits.length,
    sessions: sessions.length,
    codes: codes.length,
    invitations: invitations.length,
    changes: changes.length,
    plus: plus.length,
  }
}
