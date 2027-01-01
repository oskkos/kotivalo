// Input of the subscription's server functions (openspec: plus-subscription).
import { z } from 'zod'
import { PLUS_INTERVALS } from '#/lib/plus-price'

/**
 * The interval and the accepted terms of use: the price is decided on the
 * server, and the accepted version is already on the account.
 */
export const startPurchaseInput = z.object({
  interval: z.enum(PLUS_INTERVALS),
  termsAccepted: z.literal(true, { error: 'terms_not_accepted' }),
})
