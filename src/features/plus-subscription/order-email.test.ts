import { describe, expect, test } from 'vitest'
import { SELLER_NAME, supportAddress } from '#/lib/support'
import { orderConfirmationEmail } from './order-email'

describe('The order confirmation', () => {
  test.each([
    ['fi', '49,00 €', '10.1.2027', '10.1.2028', '24.1.2027'],
    ['sv', '49,00 €', '10.1.2027', '10.1.2028', '24.1.2027'],
    ['en', '€49.00', '10/01/2027', '10/01/2028', '24/01/2027'],
  ] as const)(
    'In %s it has the price, the dates, the seller and the terms',
    (locale, price, started, renews, lastDay) => {
      const email = orderConfirmationEmail({
        to: 'annika@example.com',
        locale,
        appUrl: 'https://kotivalo.example',
        subscriptionId: 'sub_1',
        interval: 'year',
        amount: 4900,
        startedAt: new Date('2027-01-10T12:00:00Z'),
        renewsAt: new Date('2028-01-10T12:00:00Z'),
      })

      const text = email.text.replaceAll('\u00a0', ' ')
      for (const part of [
        price,
        started,
        renews,
        lastDay,
        SELLER_NAME,
        supportAddress(locale),
        'https://kotivalo.example/account',
        'https://kotivalo.example/terms',
      ]) {
        expect(text).toContain(part)
      }
      expect(email.idempotencyKey).toBe('plus-order-sub_1')
    },
  )
})
