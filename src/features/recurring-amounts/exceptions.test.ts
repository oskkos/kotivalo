import { describe, expect, test } from 'vitest'
import { checkMonthException } from './exceptions'

describe('A one-off charge for a month', () => {
  test('A month without an amount is refused', () => {
    expect(checkMonthException(undefined, 0)).toBe('month_exception_no_amount')
  })

  test("The periods' own amount is refused", () => {
    expect(checkMonthException(21400, 21400)).toBe(
      'month_exception_same_amount',
    )
  })

  test('a different amount, 0 € included, is allowed', () => {
    expect(checkMonthException(21400, 0)).toBeUndefined()
    expect(checkMonthException(0, 100)).toBeUndefined()
  })
})
