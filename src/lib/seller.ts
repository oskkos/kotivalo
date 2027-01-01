// Who sells Kotivalo Plus (openspec: plus-subscription, "The seller's
// details"). The purchase page and the order confirmation show these, and
// selling can't open in production while the address or the phone number is
// missing (src/wrangler-config.test.ts).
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
