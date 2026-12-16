import { describe, expect, test } from 'vitest'
import { CATEGORIES } from '#/features/transactions/categories'
import type { TransactionCategory } from '#/server/db/schema'
import {
  BREAKDOWN,
  ENTRY_BREAKDOWN,
  INDEX,
  noAmounts,
  sideTotal,
} from './breakdown'

describe('The categories of the statistics', () => {
  test('every entry category counts in one, on its own side', () => {
    const categories = Object.keys(CATEGORIES) as TransactionCategory[]
    const sides = categories.map(
      (category) => BREAKDOWN[INDEX[ENTRY_BREAKDOWN[category]]].side,
    )
    expect(sides).toEqual(
      categories.map((category) =>
        CATEGORIES[category].type === 'income' ? 'income' : 'costs',
      ),
    )
  })

  test('the totals add up the categories of their side', () => {
    const amounts = noAmounts().map((_, i) => 10 ** i)
    expect(sideTotal(amounts, 'income')).toBe(11)
    expect(sideTotal(amounts, 'costs')).toBe(11111100)
  })
})
