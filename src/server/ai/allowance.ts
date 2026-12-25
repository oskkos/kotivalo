// The AI allowance, shared by every feature that reads documents (openspec:
// receipt-reading, "The day's readings"; charge-invoice-reading): pages, not
// readings, counted under one key per user and one for everybody, so the 20
// pages a day are shared by construction. `consumeLimit` is passed in; the
// counters are in D1 (platform/limits.server.ts).
import { AI_PAGES_PER_DAY } from '#/lib/receipt-reading'
import type { Logger } from '#/server/log/log'
import type { LimitResult, LimitRule } from '#/server/platform/limits.server'

/** One window for the allowance: 24 hours from a user's first counted page. */
const ALLOWANCE_WINDOW_SECONDS = 86_400

/** Pages all users together may have read in a window. */
export const AI_PAGES_ALL_PER_DAY = 3000

/** The key and rule of one user's allowance. */
export const userAllowance = (
  userId: string,
): { key: string; rule: LimitRule } => ({
  key: `ai:user:${userId}`,
  rule: { windowSeconds: ALLOWANCE_WINDOW_SECONDS, max: AI_PAGES_PER_DAY },
})

/** The key and rule of the cap of all users. */
export const sharedAllowance: { key: string; rule: LimitRule } = {
  key: 'ai:all',
  rule: { windowSeconds: ALLOWANCE_WINDOW_SECONDS, max: AI_PAGES_ALL_PER_DAY },
}

/** What counting pages needs of a feature's dependencies. */
export interface AllowanceDeps {
  /** The signed-in user. */
  userId: string
  /** Counts `amount` pages against a key (`consumeLimit`). */
  consumeLimit: (
    key: string,
    rule: LimitRule,
    amount?: number,
  ) => Promise<LimitResult>
  log: Logger
  now: () => Date
}

/**
 * The allowance's two counters, in order: the user's own first, so a user over
 * their allowance doesn't use up the shared one. One page is counted before
 * the call, because a PDF's length is known only from the answer. `left` is
 * the pages the user may still read, the counted one included, which caps the
 * pages the feature asks for. Otherwise when the user's own allowance ends,
 * or the refusal when the shared one is used up.
 */
export async function countFirstPage(
  deps: AllowanceDeps,
  propertyId: string,
): Promise<
  | { ok: false; reason: 'reading_unavailable' }
  | { availableAt: string }
  | { left: number }
> {
  const own = userAllowance(deps.userId)
  const mine = await deps.consumeLimit(own.key, own.rule, 1)
  if (!mine.allowed) {
    deps.log.warn('ai.allowance_reached', { userId: deps.userId, propertyId })
    return {
      availableAt: new Date(
        deps.now().getTime() + mine.retryAfterSeconds * 1000,
      ).toISOString(),
    }
  }
  const all = await deps.consumeLimit(
    sharedAllowance.key,
    sharedAllowance.rule,
    1,
  )
  if (!all.allowed) {
    deps.log.error('ai.allowance_exhausted', { propertyId })
    return { ok: false, reason: 'reading_unavailable' }
  }
  return { left: AI_PAGES_PER_DAY - mine.count + 1 }
}

/** The pages beyond the first that the provider read, counted without refusing. */
export async function countOtherPages(
  deps: AllowanceDeps,
  pages: number,
): Promise<void> {
  const more = Math.floor(pages) - 1
  if (more < 1) {
    return
  }
  const own = userAllowance(deps.userId)
  await deps.consumeLimit(own.key, own.rule, more)
  await deps.consumeLimit(sharedAllowance.key, sharedAllowance.rule, more)
}
