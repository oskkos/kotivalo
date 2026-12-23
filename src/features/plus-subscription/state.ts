// What a subscription's state means for Plus, as pure functions (openspec:
// plus-subscription, "Plus follows the paid subscription" and "Withdrawing
// from the purchase"). No database and no provider here.
import { addDays, isoDateInFinland } from '#/lib/dates'
import type { ProviderSubscription } from '#/server/billing/billing'

/** Days after the purchase that the right to withdraw lasts, as the texts say. */
export const WITHDRAWAL_RIGHT_DAYS = 14

/** Days after the purchase that the withdrawal function stays available. */
export const WITHDRAWAL_FUNCTION_DAYS = 18

/**
 * Whether a status gives Plus: an active subscription, and one whose renewal
 * is being retried (`past_due`). An `incomplete` first payment gives none,
 * and neither does an ended or given-up one.
 */
export function givesPlus(status: string | null): boolean {
  return status === 'active' || status === 'trialing' || status === 'past_due'
}

const newestFirst = (a: ProviderSubscription, b: ProviderSubscription) =>
  b.startedAt.getTime() - a.startedAt.getTime() || a.id.localeCompare(b.id)

/**
 * The subscription the app stores for a customer: the newest of those that
 * give Plus, or when none does, the newest of all. `undefined` when the
 * customer has none. `doubled` is true when more than one gives Plus.
 */
export function chooseSubscription(
  subscriptions: readonly ProviderSubscription[],
): {
  chosen: ProviderSubscription | undefined
  doubled: boolean
} {
  const entitled = subscriptions
    .filter((s) => givesPlus(s.status))
    .sort(newestFirst)
  if (entitled.length > 0) {
    return { chosen: entitled[0], doubled: entitled.length > 1 }
  }
  return { chosen: [...subscriptions].sort(newestFirst)[0], doubled: false }
}

/** The last calendar day, in Finland, on which a purchase can be withdrawn. */
export function withdrawalLastDay(startedAt: Date): string {
  return addDays(isoDateInFinland(startedAt), WITHDRAWAL_FUNCTION_DAYS)
}

/**
 * Whether the withdrawal function is open: through the 18th day after the
 * purchase in Finland's time (the right itself is 14 days; the extra days
 * cover a last day on a weekend or holiday). Compared by calendar date, so
 * the daylight saving change doesn't move the boundary.
 */
export function withdrawalOpen(startedAt: Date, now: Date): boolean {
  return isoDateInFinland(now) <= withdrawalLastDay(startedAt)
}
