// Input of the subscription's server functions (openspec: plus-subscription).
import { z } from 'zod'
import { PLUS_INTERVALS } from '#/lib/plus-price'

/** The interval alone: the price is decided on the server. */
export const startPurchaseInput = z.object({
  interval: z.enum(PLUS_INTERVALS),
})
