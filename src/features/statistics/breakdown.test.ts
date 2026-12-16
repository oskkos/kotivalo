import { describe, expect, test } from 'vitest'
import { CATEGORIES } from '#/features/transactions/categories'
import type { TransactionCategory } from '#/server/db/schema'
import { amountsOf } from '#/test/statistics'
import {
  BREAKDOWN,
  ENTRY_BREAKDOWN,
  INDEX,
  noAmounts,
  segmentsOf,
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

  test('each side is stacked from zero, without the categories that have no amount', () => {
    const amounts = amountsOf({
      rent_payments: 89000,
      other_income: 5000,
      maintenance_charge: 20000,
      annual_repairs: 12000,
      other_costs: 1500,
    })
    expect(segmentsOf(amounts, 'income')).toEqual([
      { key: 'rent_payments', from: 0, to: 89000 },
      { key: 'other_income', from: 89000, to: 94000 },
    ])
    expect(segmentsOf(amounts, 'costs')).toEqual([
      { key: 'maintenance_charge', from: 0, to: 20000 },
      { key: 'annual_repairs', from: 20000, to: 32000 },
      { key: 'other_costs', from: 32000, to: 33500 },
    ])
  })
})
