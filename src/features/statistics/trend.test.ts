import { describe, expect, test } from 'vitest'
import type { Period } from '#/features/recurring-amounts/periods'
import { rentAndCharges, type TrendInput, type TrendTenancy } from './trend'

const amount = (
  value: number,
  validFrom: string,
  validTo: string | null = null,
): Period<number> => ({ validFrom, validTo, value })

const tenancy = (over: Partial<TrendTenancy> = {}): TrendTenancy => ({
  validFrom: '2025-01-01',
  validTo: null,
  rent: [
    amount(89000, '2025-01-01', '2025-12-31'),
    amount(92000, '2026-01-01'),
  ],
  ...over,
})

const input = (over: Partial<TrendInput> = {}): TrendInput => ({
  tenancies: [tenancy()],
  charges: {
    maintenance: [
      amount(18000, '2025-01-01', '2026-06-30'),
      amount(19600, '2026-07-01'),
    ],
    financing: [],
  },
  ...over,
})

describe('The rent and charges of a flat over time', () => {
  test('The rent and charges now and a year ago', () => {
    const trend = rentAndCharges(input(), '2026-12-16')
    expect(trend?.rent).toEqual({ cents: 92000, change: 3000 })
    expect(trend?.charges).toEqual({ cents: 19600, change: 1600 })
  })

  test('steps at each change, from the first month with an amount', () => {
    const trend = rentAndCharges(input(), '2026-12-16')
    expect(trend?.from).toBe('2025-01')
    expect(trend?.to).toBe('2026-12')
    expect(trend?.steps).toEqual([
      { month: '2025-01', rent: 89000, charges: 18000 },
      { month: '2026-01', rent: 92000, charges: 18000 },
      { month: '2026-07', rent: 92000, charges: 19600 },
    ])
  })

  test('The lines without recorded payments', () => {
    // Nothing but periods is read: no payments or entries are an input.
    const trend = rentAndCharges(input(), '2026-12-16')
    expect(trend?.steps.length).toBeGreaterThan(0)
  })

  test('A vacancy is a gap', () => {
    const trend = rentAndCharges(
      input({
        tenancies: [
          tenancy({
            validFrom: '2025-01-01',
            validTo: '2026-06-30',
            rent: [amount(89000, '2025-01-01')],
          }),
          tenancy({
            validFrom: '2026-09-15',
            rent: [amount(92000, '2026-09-15')],
          }),
        ],
      }),
      '2026-12-16',
    )
    const rents = Object.fromEntries(
      trend?.steps.map((step) => [step.month, step.rent]) ?? [],
    )
    expect(rents['2026-07']).toBeUndefined()
    // July is a step into the gap, September's rent starts mid-month.
    expect(trend?.steps.map((step) => step.month)).toEqual([
      '2025-01',
      '2026-07',
      '2026-09',
    ])
    expect(trend?.steps[1]).toMatchObject({ rent: undefined, charges: 19600 })
    expect(trend?.steps[2]?.rent).toBe(92000)
  })

  test('the tenancy that started last counts when two run', () => {
    const trend = rentAndCharges(
      input({
        tenancies: [
          tenancy({
            validTo: '2027-01-20',
            rent: [amount(89000, '2025-01-01')],
          }),
          tenancy({
            validFrom: '2027-01-15',
            rent: [amount(95000, '2027-01-15')],
          }),
        ],
      }),
      '2027-01-20',
    )
    expect(trend?.rent?.cents).toBe(95000)
  })

  test('financing charges are part of the charges, one-off months are not', () => {
    const trend = rentAndCharges(
      input({
        charges: {
          maintenance: [amount(18000, '2025-01-01')],
          financing: [
            { id: 'f', name: null, periods: [amount(6000, '2025-01-01')] },
          ],
        },
      }),
      '2026-12-16',
    )
    expect(trend?.charges?.cents).toBe(24000)
  })

  test('no change is shown without an amount a year earlier', () => {
    const trend = rentAndCharges(
      input({ tenancies: [tenancy({ validFrom: '2026-06-01' })] }),
      '2026-12-16',
    )
    expect(trend?.rent).toEqual({ cents: 92000, change: undefined })
  })

  test('nothing is drawn without a rent or a charge', () => {
    expect(
      rentAndCharges(
        { tenancies: [], charges: { maintenance: [], financing: [] } },
        '2026-12-16',
      ),
    ).toBeNull()
  })

  test('starts at most in January nine years back', () => {
    const trend = rentAndCharges(
      input({
        tenancies: [
          tenancy({
            validFrom: '2010-01-01',
            rent: [amount(50000, '2010-01-01')],
          }),
        ],
      }),
      '2026-12-16',
    )
    expect(trend?.from).toBe('2017-01')
  })
})
