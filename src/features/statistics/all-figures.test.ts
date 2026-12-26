import { describe, expect, test } from 'vitest'
import { addMonths, daysInMonth } from '#/lib/dates'
import { amountsOf } from '#/test/statistics'
import { allFigures } from './all-figures'
import { statisticsFigures, type ViewMode } from './figures'
import type { FlatStatistics, MonthFigures } from './months'

const TODAY = '2026-12-16'

/** A flat's months from `start` to the latest full month before today. */
const flat = (
  start: string,
  amounts: (month: string) => Parameters<typeof amountsOf>[0],
): FlatStatistics => {
  const months: MonthFigures[] = []
  const last = addMonths(TODAY.slice(0, 7), -1)
  for (let month = start; month <= last; month = addMonths(month, 1)) {
    months.push({
      amounts: amountsOf(amounts(month)),
      days: daysInMonth(month),
      occupied: daysInMonth(month),
    })
  }
  return { start, months }
}

const figuresOf = (flats: FlatStatistics[], view: ViewMode) => {
  const result = statisticsFigures(flats, view, TODAY)
  if (result === null) {
    throw new Error('no figures')
  }
  return result
}

describe('The statistics figures in one table', () => {
  test('The figures in one table', () => {
    const figures = figuresOf(
      [
        flat('2026-11', () => ({
          rent_payments: 89000,
          maintenance_charge: 20000,
          annual_repairs: 12000,
        })),
      ],
      'month',
    )
    const table = allFigures(figures, 'month')
    expect(table.columns.map(({ key }) => key)).toEqual(['2026-11', 'total'])
    expect(table.rows.map(({ key, cents }) => [key, cents])).toEqual([
      ['rent_payments', [89000, 89000]],
      ['income', [89000, 89000]],
      ['maintenance_charge', [20000, 20000]],
      ['annual_repairs', [12000, 12000]],
      ['costs', [32000, 32000]],
      ['net', [57000, 57000]],
    ])
  })

  test('The years in one table', () => {
    const figures = figuresOf(
      [flat('2025-06', () => ({ rent_payments: 89000 }))],
      'year',
    )
    const table = allFigures(figures, 'year')
    expect(
      table.columns.map((column) =>
        column.kind === 'total'
          ? 'total'
          : [
              column.bar.key,
              column.bar.partial,
              column.bar.from,
              column.bar.to,
            ],
      ),
    ).toEqual([
      ['2025', true, '2025-06', '2025-12'],
      ['2026', true, '2026-01', '2026-11'],
      'total',
    ])
    expect(table.columns.map(({ kind }) => kind)).toEqual([
      'year',
      'year',
      'total',
    ])
  })

  test('the rows of each column add up to its income, costs and net result', () => {
    const figures = figuresOf(
      [
        flat('2026-01', (month) => ({
          rent_payments: 89000,
          other_income: month === '2026-03' ? 5000 : 0,
          maintenance_charge: 20000,
          improvements: month === '2026-05' ? 70000 : 0,
        })),
      ],
      'month',
    )
    const { columns, rows } = allFigures(figures, 'month')
    const cell = (key: string, column: number) =>
      rows.find((row) => row.key === key)?.cents[column] ?? 0
    columns.forEach((_, i) => {
      const income = rows
        .filter((row) => row.kind === 'category' && row.side === 'income')
        .reduce((sum, row) => sum + row.cents[i], 0)
      const costs = rows
        .filter((row) => row.kind === 'category' && row.side === 'costs')
        .reduce((sum, row) => sum + row.cents[i], 0)
      expect(income).toBe(cell('income', i))
      expect(costs).toBe(cell('costs', i))
      expect(cell('income', i) - cell('costs', i)).toBe(cell('net', i))
    })
    // A category with an amount in one month only has a row, zero elsewhere.
    expect(rows.map(({ key }) => key)).toContain('other_income')
    expect(cell('other_income', 2)).toBe(5000)
    expect(cell('other_income', 3)).toBe(0)
  })
})
