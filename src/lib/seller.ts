// Who sells Kotivalo Plus (openspec: plus-subscription, "The seller's
// details"). The purchase page and the order confirmation show these, and
// selling can't open in production while the address or the phone number is
// missing (src/wrangler-config.test.ts).
import { m } from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'

export interface Seller {
  name: string
  businessId: string
  /** The geographical address of the place of business; null until given. */
  address: string | null
  phone: string | null
}

export const SELLER: Seller = {
  name: 'Oskari Kosonen',
  businessId: '3675431-4',
  address: null,
  phone: null,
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
