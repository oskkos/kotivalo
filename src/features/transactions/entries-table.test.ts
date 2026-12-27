import { describe, expect, test } from 'vitest'
import { categoryCounts, netOf, shownCategory } from './entries-table'

const entries = [
  { type: 'expense', category: 'insurance', amount: 9800 },
  { type: 'expense', category: 'annual_repair', amount: 14550 },
  { type: 'income', category: 'other_income', amount: 4000 },
  { type: 'expense', category: 'annual_repair', amount: 100 },
] as const

describe('The entries as a table on wide screens', () => {
  test('the categories with entries are counted in the order of the form', () => {
    expect(categoryCounts(entries)).toEqual([
      { category: 'other_income', count: 1 },
      { category: 'annual_repair', count: 2 },
      { category: 'insurance', count: 1 },
    ])
    expect(categoryCounts([])).toEqual([])
  })

  test('a category without entries shows them all', () => {
    expect(shownCategory(entries, 'insurance')).toBe('insurance')
    expect(shownCategory(entries, 'improvement')).toBeUndefined()
    expect(shownCategory(entries, undefined)).toBeUndefined()
  })

  test('the sum is the income minus the expenses', () => {
    expect(netOf(entries)).toBe(4000 - 9800 - 14550 - 100)
    expect(netOf([])).toBe(0)
  })
})
