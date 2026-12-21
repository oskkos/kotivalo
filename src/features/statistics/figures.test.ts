import { describe, expect, test } from 'vitest'
import { statisticsFigures } from './figures'
import { addMonths, daysInMonth } from '#/lib/dates'
import { amountsOf } from '#/test/statistics'
import type { FlatStatistics, MonthFigures } from './months'

const TODAY = '2027-03-15'

interface MonthInput {
  /** Rent payments. */
  income?: number
  /** The maintenance charge. */
  costs?: number
  days?: number
  occupied?: number
}

/** A flat's months from `start` to the latest full month before `today`. */
const flat = (
  start: string,
  figures: (month: string) => MonthInput = () => ({}),
  today = TODAY,
): FlatStatistics => {
  const months: MonthFigures[] = []
  const last = addMonths(today.slice(0, 7), -1)
  for (let month = start; month <= last; month = addMonths(month, 1)) {
    const { income = 89000, costs = 26000, ...days } = figures(month)
    months.push({
      amounts: amountsOf({ rent_payments: income, maintenance_charge: costs }),
      days: daysInMonth(month),
      occupied: daysInMonth(month),
      ...days,
    })
  }
  return { start, months }
}

const figuresOf = (
  flats: FlatStatistics[],
  view: 'month' | 'year' = 'month',
) => {
  const result = statisticsFigures(flats, view, TODAY)
  if (result === null) {
    throw new Error('no figures')
  }
  return result
}

describe('The net result chart', () => {
  test('The latest 12 months', () => {
    const result = figuresOf([flat('2025-01')])
    expect(result.bars.map((bar) => bar.key)).toEqual([
      '2026-03',
      '2026-04',
      '2026-05',
      '2026-06',
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
    ])
    expect(result.net).toBe(756000)
    expect(result.period).toEqual({ from: '2026-03', to: '2027-02' })
  })

  test('Fewer than 12 months', () => {
    const result = figuresOf([flat('2026-12')])
    expect(result.bars).toHaveLength(3)
    expect(result.period).toEqual({ from: '2026-12', to: '2027-02' })
    expect(result.comparison).toEqual({ kind: 'unavailable' })
  })

  test('A month below zero', () => {
    const result = figuresOf([
      flat('2027-02', () => ({ income: 89000, costs: 300000 })),
    ])
    expect(result.bars[0]?.net).toBe(-211000)
  })

  test('there are no figures before a flat has a full month', () => {
    expect(
      statisticsFigures([{ start: null, months: [] }], 'month', TODAY),
    ).toBeNull()
    expect(statisticsFigures([], 'month', TODAY)).toBeNull()
  })

  test('The years', () => {
    const result = figuresOf([flat('2025-06')], 'year')
    expect(result.bars.map((bar) => [bar.key, bar.partial])).toEqual([
      ['2025', true],
      ['2026', false],
      ['2027', true],
    ])
    expect(result.bars[0]).toMatchObject({ from: '2025-06', to: '2025-12' })
    expect(result.bars[2]).toMatchObject({ from: '2027-01', to: '2027-02' })
    expect(result.period).toEqual({ from: '2025-06', to: '2027-02' })
  })

  test('The sum of the years', () => {
    const result = figuresOf([flat('2025-01')], 'year')
    expect(result.period).toEqual({ from: '2025-01', to: '2027-02' })
    // 26 months at 89000 - 26000.
    expect(result.net).toBe(1638000)
  })

  test('January opens on the previous year', () => {
    const result = statisticsFigures(
      [flat('2025-06', () => ({}), '2027-01-20')],
      'year',
      '2027-01-20',
    )
    expect(result?.bars.map((bar) => bar.key)).toEqual(['2025', '2026'])
    expect(result?.bars[0]).toMatchObject({
      partial: true,
      from: '2025-06',
      to: '2025-12',
    })
    expect(result?.period).toEqual({ from: '2025-06', to: '2026-12' })
    expect(result?.net).toBe(19 * 63000)
  })
})

describe('The comparison with the period before', () => {
  test('A better year than the one before', () => {
    const result = figuresOf([
      flat('2025-01', (month) => ({
        income: month < '2026-03' ? 87000 : 89000,
      })),
    ])
    expect(result.net).toBe(756000)
    expect(result.comparison).toEqual({
      kind: 'difference',
      cents: 24000,
      against: { from: '2025-03', to: '2026-02' },
    })
  })

  test('No comparison in the yearly view', () => {
    const result = figuresOf([flat('2025-01')], 'year')
    expect(result.comparison).toEqual({ kind: 'none' })
  })

  test('Not enough data to compare', () => {
    const result = figuresOf([flat('2025-06')])
    expect(result.bars).toHaveLength(12)
    expect(result.comparison).toEqual({ kind: 'unavailable' })
  })

  test('A new flat without the earlier period', () => {
    const old = flat('2024-01')
    const young = flat('2026-09')
    expect(figuresOf([old, young]).comparison).toEqual({ kind: 'unavailable' })
    expect(figuresOf([old]).comparison.kind).toBe('difference')
  })
})

describe('Occupancy rate and costs as a share of income', () => {
  test('A vacancy between two tenancies', () => {
    const result = figuresOf([
      flat('2025-01', (month) => (month === '2026-09' ? { occupied: 0 } : {})),
    ])
    // 335 of the 365 days of the 12 months.
    expect(result.occupancy).toEqual({ kind: 'percent', percent: 92 })
    // 759 of the 789 days from 2025-01-01 to 2027-02-28.
    const years = figuresOf(
      [
        flat('2025-01', (month) =>
          month === '2026-09' ? { occupied: 0 } : {},
        ),
      ],
      'year',
    )
    expect(years.occupancy).toEqual({ kind: 'percent', percent: 96 })
  })

  test('Two flats by days', () => {
    const letWithoutBreak = flat('2025-01')
    const second = flat('2026-09', (month) =>
      month === '2026-11' || month === '2026-12' ? { occupied: 0 } : {},
    )
    // 365 + 181 days, of which 365 + 120 let.
    expect(figuresOf([letWithoutBreak, second]).occupancy).toEqual({
      kind: 'percent',
      percent: 89,
    })
  })

  test('Days are summed before they are divided', () => {
    const a = flat('2025-01', () => ({ days: 31, occupied: 31 }))
    const b = flat('2026-09', () => ({ days: 30, occupied: 0 }))
    const result = figuresOf([a, b])
    // 12 × 31 = 372 and 6 × 30 = 180: 372 of 552 days.
    expect(result.occupancy).toEqual({ kind: 'percent', percent: 67 })
  })

  test("Days before the first tenancy don't count", () => {
    const result = figuresOf([
      flat('2026-02', () => ({ days: 28, occupied: 28 })),
    ])
    expect(result.occupancy).toEqual({ kind: 'percent', percent: 100 })
  })

  test('a flat with no days has no rate', () => {
    const result = figuresOf([
      flat('2027-02', () => ({ days: 0, occupied: 0 })),
    ])
    expect(result.occupancy).toEqual({ kind: 'none', reason: 'no_days' })
  })

  test('Costs as a share of income', () => {
    const result = figuresOf([
      flat('2027-02', () => ({ income: 1068000, costs: 312000 })),
    ])
    expect(result.costsShare).toEqual({ kind: 'percent', percent: 29 })
  })

  test('Costs over the income', () => {
    const result = figuresOf([
      flat('2027-02', () => ({ income: 1068000, costs: 1112000 })),
    ])
    expect(result.costsShare).toEqual({ kind: 'percent', percent: 104 })
  })

  test('No income in the period', () => {
    const result = figuresOf([
      flat('2027-02', () => ({ income: 0, costs: 4000 })),
    ])
    expect(result.costsShare).toEqual({ kind: 'none', reason: 'no_income' })
  })
})

describe('Income and costs by category', () => {
  test('the bars and the period carry the sums of each category', () => {
    const a = flat('2027-01')
    const b = flat('2027-02', () => ({ income: 50000, costs: 10000 }))
    const result = figuresOf([a, b])
    expect(result.bars.map((bar) => bar.amounts)).toEqual([
      amountsOf({ rent_payments: 89000, maintenance_charge: 26000 }),
      amountsOf({ rent_payments: 139000, maintenance_charge: 36000 }),
    ])
    expect(result.amounts).toEqual(
      amountsOf({ rent_payments: 228000, maintenance_charge: 62000 }),
    )
    expect(result).toMatchObject({ income: 228000, costs: 62000, net: 166000 })
  })

  test('the sums of the years are those of every year shown', () => {
    const result = figuresOf(
      [
        flat('2026-01', (month) =>
          month === '2026-03' ? { costs: 326000 } : {},
        ),
      ],
      'year',
    )
    expect(result.bars[0]?.amounts).toEqual(
      amountsOf({
        rent_payments: 12 * 89000,
        maintenance_charge: 11 * 26000 + 326000,
      }),
    )
    expect(result.amounts).toEqual(
      amountsOf({
        rent_payments: 14 * 89000,
        maintenance_charge: 13 * 26000 + 326000,
      }),
    )
  })
})
