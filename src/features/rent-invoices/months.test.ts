import { describe, expect, test } from 'vitest'
import {
  defaultMonth,
  defaultPeriod,
  MAX_INVOICE_MONTHS,
  periodProblem,
} from './months'

const month = (value: string, due = 5) => ({
  month: value,
  dueDate: `${value}-${String(due).padStart(2, '0')}` as const,
})

const open = Array.from({ length: 20 }, (_, i) =>
  month(
    `${String(2026 + Math.floor((i + 8) / 12))}-${String(((i + 8) % 12) + 1).padStart(2, '0')}`,
  ),
)

describe('Downloading a rent invoice', () => {
  test('The default period', () => {
    expect(defaultPeriod(open, '2027-01-10')).toEqual({
      from: '2027-02',
      to: '2028-01',
    })
    expect(MAX_INVOICE_MONTHS).toBe(12)
  })

  test('The default month', () => {
    expect(defaultMonth(open, '2027-01-10')).toBe('2027-02')
  })

  test('The due date today is still this month', () => {
    expect(defaultMonth(open, '2027-01-05')).toBe('2027-01')
    expect(defaultPeriod(open, '2027-01-05')).toEqual({
      from: '2027-01',
      to: '2027-12',
    })
  })

  test('A tenancy that has ended offers its last month', () => {
    expect(
      defaultMonth([month('2026-09'), month('2026-10')], '2027-01-10'),
    ).toBe('2026-10')
    expect(defaultMonth([], '2027-01-10')).toBeUndefined()
  })

  test('The months end with a fixed term', () => {
    const fixed = [
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
      '2027-03',
      '2027-04',
      '2027-05',
    ].map((value) => month(value))
    expect(defaultPeriod(fixed, '2027-01-10')).toEqual({
      from: '2027-02',
      to: '2027-05',
    })
  })

  test('A reversed period is refused', () => {
    expect(periodProblem('2027-05', '2027-03')).toBe(
      'rent_invoice_period_reversed',
    )
    expect(periodProblem('2027-03', '2027-03')).toBeUndefined()
    expect(periodProblem('2027-03', '2027-05')).toBeUndefined()
  })

  test('A period longer than twelve months is refused', () => {
    expect(periodProblem('2027-02', '2028-01')).toBeUndefined()
    expect(periodProblem('2027-02', '2028-02')).toBe(
      'rent_invoice_period_too_long',
    )
    expect(periodProblem('2027-02', '2030-01')).toBe(
      'rent_invoice_period_too_long',
    )
  })
})
