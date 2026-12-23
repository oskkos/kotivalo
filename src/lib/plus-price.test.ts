import { describe, expect, test } from 'vitest'
import { plusPrice, plusYearlySaving } from './plus-price'

describe('plusPrice', () => {
  test('the yearly price is 49,00 €', () => {
    expect(plusPrice('year')).toBe(4900)
  })

  test('the monthly price is 4,90 €', () => {
    expect(plusPrice('month')).toBe(490)
  })
})

describe('plusYearlySaving', () => {
  test('a year saves 9,80 € against twelve months', () => {
    expect(plusYearlySaving()).toBe(980)
  })
})
