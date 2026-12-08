import { describe, expect, test } from 'vitest'
import { deductionOf, deductionToStore } from './deduction'

describe('Choosing how an improvement is deducted', () => {
  test('an improvement gives its own choice', () => {
    expect(
      deductionOf({
        category: 'improvement',
        improvementDeduction: 'acquisition_cost',
      }),
    ).toBe('acquisition_cost')
    expect(
      deductionOf({
        category: 'improvement',
        improvementDeduction: 'ten_year',
      }),
    ).toBe('ten_year')
  })

  test('an improvement with no stored choice is read as the ten-year deduction', () => {
    expect(
      deductionOf({ category: 'improvement', improvementDeduction: null }),
    ).toBe('ten_year')
  })

  test('another category has no choice, whatever is stored', () => {
    expect(
      deductionOf({
        category: 'annual_repair',
        improvementDeduction: 'ten_year',
      }),
    ).toBeNull()
  })

  test('only an improvement stores a choice', () => {
    expect(
      deductionToStore({
        category: 'improvement',
        improvementDeduction: 'acquisition_cost',
      }),
    ).toBe('acquisition_cost')
    expect(
      deductionToStore({
        category: 'insurance',
        improvementDeduction: 'ten_year',
      }),
    ).toBeNull()
  })
})
