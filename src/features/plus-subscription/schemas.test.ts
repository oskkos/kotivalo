import { describe, expect, test } from 'vitest'
import { startPurchaseInput } from './schemas'

describe('The purchase page', () => {
  test('A start without accepting the terms is refused', () => {
    for (const input of [
      { interval: 'year' },
      { interval: 'year', termsAccepted: false },
    ]) {
      const result = startPurchaseInput.safeParse(input)

      expect(result.success).toBe(false)
      expect(result.error?.issues[0]?.message).toBe('terms_not_accepted')
    }
    expect(
      startPurchaseInput.safeParse({ interval: 'year', termsAccepted: true })
        .success,
    ).toBe(true)
  })
})
