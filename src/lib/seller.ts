// Who sells Kotivalo Plus (openspec: plus-subscription, "The seller's
// details"). The purchase page, the terms of sale and the order confirmation
// show these. The repository is public, so the address and the phone number
// are not in it: they come from the deployment's settings SELLER_ADDRESS and
// SELLER_PHONE, through the request context's `seller`. Selling can't open in
// production without them (src/wrangler-config.test.ts).
import { m } from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'

export interface Seller {
  name: string
  businessId: string
  /** The geographical address of the place of business; null until given. */
  address: string | null
  phone: string | null
}

/** What is the same in every deployment. */
export const SELLER = {
  name: 'Oskari Kosonen',
  businessId: '3675431-4',
} as const

/** The seller with the deployment's details; an empty one is not given. */
export function sellerFrom(settings: {
  SELLER_ADDRESS?: string | undefined
  SELLER_PHONE?: string | undefined
}): Seller {
  const given = (value = '') => value.trim() || null
  return {
    ...SELLER,
    address: given(settings.SELLER_ADDRESS),
    phone: given(settings.SELLER_PHONE),
  }
}

/**
 * The seller's name, business ID and, once given, address and phone number in
 * a line of running text, as the terms of sale name the seller.
 */
export function sellerDetails(seller: Seller, locale: Locale): string {
  const { name, businessId, address, phone } = seller
  return [m.plus_seller_name({ name, businessId }, { locale }), address, phone]
    .filter((part) => part !== null)
    .join(', ')
}
