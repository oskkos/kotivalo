import { describe, expect, test } from 'vitest'
import type {
  MonthException,
  Period,
} from '#/features/recurring-amounts/periods'
import {
  rentAndCharges,
  trendPeriods,
  type TrendInput,
  type TrendTenancy,
} from './trend'

const amount = (
  value: number,
  validFrom: string,
  validTo: string | null = null,
): Period<number> => ({ validFrom, validTo, value })

const oneOff = (month: string, cents: number): MonthException => ({
  id: `one-off-${month}`,
  month,
  amount: cents,
  note: null,
})

const tenancy = (over: Partial<TrendTenancy> = {}): TrendTenancy => ({
  validFrom: '2025-01-01',
  validTo: null,
  rent: [
    amount(89000, '2025-01-01', '2025-12-31'),
    amount(92000, '2026-01-01'),
  ],
  rentExceptions: [],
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
    exceptions: {},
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

  test('financing charges are part of the charges', () => {
    const trend = rentAndCharges(
      input({
        charges: {
          maintenance: [amount(18000, '2025-01-01')],
          financing: [
            { id: 'f', name: null, periods: [amount(6000, '2025-01-01')] },
          ],
          exceptions: {},
        },
      }),
      '2026-12-16',
    )
    expect(trend?.charges?.cents).toBe(24000)
  })

  test('A one-off rent in the line', () => {
    const trend = rentAndCharges(
      input({
        tenancies: [
          tenancy({
            validFrom: '2026-01-01',
            rent: [amount(89000, '2026-01-01')],
            rentExceptions: [oneOff('2026-12', 60000)],
          }),
        ],
        charges: { maintenance: [], financing: [], exceptions: {} },
      }),
      '2027-03-15',
    )
    expect(trend?.steps).toEqual([
      { month: '2026-01', rent: 89000, charges: undefined },
      {
        month: '2026-12',
        rent: 60000,
        charges: undefined,
        rentOneOff: true,
      },
      { month: '2027-01', rent: 89000, charges: undefined },
    ])
    expect(trend?.rent).toEqual({ cents: 89000, change: 0 })
  })

  test('A one-off charge in the line', () => {
    const trend = rentAndCharges(
      {
        tenancies: [],
        charges: {
          maintenance: [amount(18000, '2026-01-01')],
          financing: [
            { id: 'f', name: null, periods: [amount(6000, '2026-01-01')] },
          ],
          exceptions: { maintenance: [oneOff('2026-11', 36000)] },
        },
      },
      '2026-12-16',
    )
    expect(trend?.steps).toEqual([
      { month: '2026-01', rent: undefined, charges: 24000 },
      {
        month: '2026-11',
        rent: undefined,
        charges: 42000,
        chargesOneOff: true,
      },
      { month: '2026-12', rent: undefined, charges: 24000 },
    ])
  })

  test('a one-off financing charge is found by its id', () => {
    const trend = rentAndCharges(
      {
        tenancies: [],
        charges: {
          maintenance: [amount(18000, '2026-01-01')],
          financing: [
            { id: 'f', name: null, periods: [amount(6000, '2026-01-01')] },
          ],
          exceptions: { f: [oneOff('2026-12', 0)] },
        },
      },
      '2026-12-16',
    )
    expect(trend?.charges).toEqual({
      cents: 18000,
      usual: 24000,
      change: undefined,
    })
  })

  test("A one-off month doesn't change the comparison", () => {
    const yearAgo = rentAndCharges(
      input({
        tenancies: [tenancy({ rentExceptions: [oneOff('2025-12', 0)] })],
      }),
      '2026-12-16',
    )
    expect(yearAgo?.rent).toEqual({ cents: 92000, change: 3000 })
    const now = rentAndCharges(
      input({
        tenancies: [tenancy({ rentExceptions: [oneOff('2026-12', 60000)] })],
      }),
      '2026-12-16',
    )
    expect(now?.rent).toEqual({ cents: 60000, usual: 92000, change: 3000 })
  })

  test("a one-off rent in a tenancy's first month", () => {
    const trend = rentAndCharges(
      input({
        tenancies: [
          tenancy({
            validFrom: '2026-10-15',
            rent: [amount(92000, '2026-10-15')],
            rentExceptions: [oneOff('2026-10', 46000)],
          }),
        ],
        charges: { maintenance: [], financing: [], exceptions: {} },
      }),
      '2026-12-16',
    )
    expect(trend?.steps).toEqual([
      {
        month: '2026-10',
        rent: 46000,
        charges: undefined,
        rentOneOff: true,
      },
      { month: '2026-11', rent: 92000, charges: undefined },
    ])
  })

  test('two one-off months in a row', () => {
    const steps = (second: number) =>
      rentAndCharges(
        input({
          tenancies: [
            tenancy({
              rentExceptions: [oneOff('2026-08', 0), oneOff('2026-09', second)],
            }),
          ],
          charges: { maintenance: [], financing: [], exceptions: {} },
        }),
        '2026-12-16',
      )?.steps.map((step) => [step.month, step.rent, step.rentOneOff])
    expect(steps(50000)).toEqual([
      ['2025-01', 89000, undefined],
      ['2026-01', 92000, undefined],
      ['2026-08', 0, true],
      ['2026-09', 50000, true],
      ['2026-10', 92000, undefined],
    ])
    // The same amount twice is one step.
    expect(steps(0)).toEqual([
      ['2025-01', 89000, undefined],
      ['2026-01', 92000, undefined],
      ['2026-08', 0, true],
      ['2026-10', 92000, undefined],
    ])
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
        {
          tenancies: [],
          charges: { maintenance: [], financing: [], exceptions: {} },
        },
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

const periodsOf = (over: Partial<TrendInput>, today: string) => {
  const trend = rentAndCharges(input(over), today)
  return trend === null
    ? []
    : trendPeriods(trend).map((p) => [p.from, p.to, p.rent, p.charges])
}

describe('The figures of a chart as a table', () => {
  test('The rent and charges as a table', () => {
    expect(
      periodsOf(
        {
          charges: {
            maintenance: [amount(18000, '2025-01-01')],
            financing: [],
            exceptions: {},
          },
        },
        '2026-12-16',
      ),
    ).toEqual([
      ['2026-01', undefined, 92000, 18000],
      ['2025-01', '2025-12', 89000, 18000],
    ])
  })

  test('a single period that still holds', () => {
    expect(
      periodsOf(
        {
          tenancies: [tenancy({ rent: [amount(89000, '2025-01-01')] })],
          charges: { maintenance: [], financing: [], exceptions: {} },
        },
        '2026-12-16',
      ),
    ).toEqual([['2025-01', undefined, 89000, undefined]])
  })

  // The rows' months with the one-off mark of the rent.
  const marksOf = (exceptions: MonthException[]) => {
    const trend = rentAndCharges(
      input({
        tenancies: [
          tenancy({
            rent: [amount(89000, '2026-01-01')],
            rentExceptions: exceptions,
          }),
        ],
      }),
      '2027-03-15',
    )
    return trend && trendPeriods(trend).map((p) => [p.from, p.rentOneOff])
  }

  test('A one-off month in the table', () => {
    const rows = periodsOf(
      {
        tenancies: [
          tenancy({
            rent: [amount(89000, '2026-01-01')],
            rentExceptions: [oneOff('2026-12', 60000)],
          }),
        ],
        charges: { maintenance: [], financing: [], exceptions: {} },
      },
      '2027-03-15',
    )
    expect(rows).toEqual([
      ['2027-01', undefined, 89000, undefined],
      ['2026-12', '2026-12', 60000, undefined],
      ['2026-01', '2026-11', 89000, undefined],
    ])
  })

  test('The current month is one-off in the table', () => {
    const rows = periodsOf(
      {
        tenancies: [
          tenancy({
            rent: [amount(89000, '2026-01-01')],
            rentExceptions: [oneOff('2027-03', 60000)],
          }),
        ],
        charges: { maintenance: [], financing: [], exceptions: {} },
      },
      '2027-03-15',
    )
    expect(rows[0]).toEqual(['2027-03', '2027-03', 60000, undefined])
    expect(marksOf([oneOff('2027-03', 60000)])?.[0]).toEqual(['2027-03', true])
  })

  test('Two one-off months with the same amount', () => {
    const rows = periodsOf(
      {
        tenancies: [
          tenancy({
            rent: [amount(89000, '2026-01-01')],
            rentExceptions: [oneOff('2027-01', 0), oneOff('2027-02', 0)],
          }),
        ],
        charges: { maintenance: [], financing: [], exceptions: {} },
      },
      '2027-03-15',
    )
    expect(rows.map((row) => row.slice(0, 3))).toEqual([
      ['2027-03', undefined, 89000],
      ['2027-02', '2027-02', 0],
      ['2027-01', '2027-01', 0],
      ['2026-01', '2026-12', 89000],
    ])
    expect(
      marksOf([oneOff('2027-01', 0), oneOff('2027-02', 0)])?.slice(0, 3),
    ).toEqual([
      ['2027-03', undefined],
      ['2027-02', true],
      ['2027-01', true],
    ])
  })

  test('A vacancy in the table', () => {
    const rows = periodsOf(
      {
        tenancies: [
          tenancy({
            validTo: '2026-06-30',
            rent: [amount(89000, '2025-01-01')],
          }),
          tenancy({
            validFrom: '2026-09-15',
            rent: [amount(92000, '2026-09-15')],
          }),
        ],
        charges: { maintenance: [], financing: [], exceptions: {} },
      },
      '2026-12-16',
    )
    expect(rows.map((row) => row.slice(0, 3))).toContainEqual([
      '2026-07',
      '2026-08',
      undefined,
    ])
  })
})
