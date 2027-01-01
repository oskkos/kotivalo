// What Kotivalo Plus costs, in integer cents. The purchase page shows these
// and the server charges exactly these, so the two can't differ (openspec:
// plus-subscription, design decision 3). A change here is for new
// subscriptions: a running one keeps its price until it is changed as the
// terms of sale allow, and the account page shows the amount stored from the
// payment provider, not these constants.

/** The monthly price in cents (4,90 €). */
export const PLUS_MONTH_CENTS = 490

/** The yearly price in cents (49,00 €). */
export const PLUS_YEAR_CENTS = 4900

/** The billing intervals of a Plus subscription. */
export const PLUS_INTERVALS = ['month', 'year'] as const

export type PlusInterval = (typeof PLUS_INTERVALS)[number]

/** The price of one interval in cents. */
export function plusPrice(interval: PlusInterval): number {
  return interval === 'year' ? PLUS_YEAR_CENTS : PLUS_MONTH_CENTS
}

/** What a year costs less than twelve months (9,80 €), in cents. */
export function plusYearlySaving(): number {
  return PLUS_MONTH_CENTS * 12 - PLUS_YEAR_CENTS
}
