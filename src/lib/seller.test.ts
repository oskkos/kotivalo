import { describe, expect, test } from 'vitest'
import { SELLER, sellerFrom } from './seller'

describe('sellerFrom', () => {
  test("takes the address and the phone number from the deployment's settings", () => {
    expect(
      sellerFrom({
        SELLER_ADDRESS: ' Esimerkkikatu 1, 00100 Helsinki\n',
        SELLER_PHONE: '+358 40 000 0000',
      }),
    ).toEqual({
      ...SELLER,
      address: 'Esimerkkikatu 1, 00100 Helsinki',
      phone: '+358 40 000 0000',
    })
  })

  test('has no detail for a setting that is missing or empty', () => {
    expect(sellerFrom({ SELLER_ADDRESS: ' ' })).toEqual({
      ...SELLER,
      address: null,
      phone: null,
    })
  })
})
