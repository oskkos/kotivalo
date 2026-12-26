import { render, screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { amountsOf } from '#/test/statistics'
import { AllFiguresTable } from './AllFiguresTable'
import { statisticsFigures, type ViewMode } from './figures'
import type { FlatStatistics } from './months'

const flatFrom = (start: string, months: number): FlatStatistics => ({
  start,
  months: Array.from({ length: months }, () => ({
    amounts: amountsOf({
      rent_payments: 89000,
      maintenance_charge: 20000,
      annual_repairs: 12000,
    }),
    days: 30,
    occupied: 30,
  })),
})

function renderTable(flat: FlatStatistics, mode: ViewMode) {
  const figures = statisticsFigures([flat], mode, '2026-12-16')
  if (figures === null) {
    throw new Error('no figures')
  }
  render(<AllFiguresTable figures={figures} mode={mode} />)
  return screen.getByRole('table', { hidden: true })
}

const textOf = (cells: HTMLElement[]) => cells.map((cell) => cell.textContent)

describe('The statistics figures in one table', () => {
  test('The figures in one table', () => {
    const table = renderTable(flatFrom('2026-11', 1), 'month')
    const headings = within(table).getAllByRole('columnheader', {
      hidden: true,
    })
    expect(textOf(headings)).toEqual(['Category', '11/2026', 'Total'])
    const rows = within(table)
      .getAllByRole('row', { hidden: true })
      .slice(1)
      .map((row) =>
        textOf(within(row).getAllByRole('cell', { hidden: true })).concat(
          within(row).getByRole('rowheader', { hidden: true }).textContent,
        ),
      )
    expect(rows.map((row) => row.at(-1))).toEqual([
      'Rent payments',
      'Income',
      'Maintenance charge',
      'Annual repairs',
      'Costs',
      'Net result',
    ])
    expect(rows[1].slice(0, 2)).toEqual(['€890.00', '€890.00'])
    expect(rows[4].slice(0, 2)).toEqual(['€320.00', '€320.00'])
    expect(rows[5].slice(0, 2)).toEqual(['€570.00', '€570.00'])
  })

  test('The years in one table', () => {
    const table = renderTable(flatFrom('2025-06', 18), 'year')
    const headings = within(table).getAllByRole('columnheader', {
      hidden: true,
    })
    expect(headings).toHaveLength(4)
    expect(headings[1]).toHaveTextContent(/^2025/)
    expect(headings[1].textContent).not.toBe('2025')
    expect(headings[2]).toHaveTextContent(/^2026/)
    expect(headings[3]).toHaveTextContent('Total')
  })

  test('a month is in two digits', () => {
    const table = renderTable(flatFrom('2026-01', 11), 'month')
    const headings = within(table).getAllByRole('columnheader', {
      hidden: true,
    })
    expect(headings[1]).toHaveTextContent(/^01\/2026$/)
  })

  test('is named, and the row names are headings of their rows', () => {
    renderTable(flatFrom('2026-11', 1), 'month')
    expect(
      screen.getByRole('region', {
        name: 'Figures in one table',
        hidden: true,
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: 'Figures in one table',
        hidden: true,
      }),
    ).toBeInTheDocument()
  })
})
