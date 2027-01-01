// The seller's details and the complaints body as lines, for the purchase page
// and the order confirmation: both must have them. A detail that hasn't been given has no line.
import type { Seller } from '#/lib/seller'
import { supportAddress } from '#/lib/support'
import { m } from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'

export function sellerLines(seller: Seller, locale: Locale): string[] {
  const { name, businessId, address, phone } = seller
  return [
    m.plus_seller_name({ name, businessId }, { locale }),
    ...(address === null
      ? []
      : [m.plus_seller_address({ address }, { locale })]),
    ...(phone === null ? [] : [m.plus_seller_phone({ phone }, { locale })]),
    m.plus_seller_email({ email: supportAddress(locale) }, { locale }),
    m.plus_seller_disputes({}, { locale }),
  ]
}
