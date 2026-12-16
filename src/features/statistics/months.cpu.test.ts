// The Workers Free plan allows 10 ms of CPU time per request (openspec:
// add-statistics, design 4). Workers tests can't measure it: workerd's clock
// stands still while code runs. This measures what each request calculates for
// every flat, the months and the rent and charges over time, in Node (V8, like
// workerd) with 10 flats and 10 years of payments, entries, charges and ten
// one-off rents, on the fastest of ten runs, as `summary.cpu.test.ts` does.
// Measured on a laptop (2026-12-16), six runs: about 6.1 ms. The breakdown by
// category took the months from 5.0 to 3.9 ms, and the one-off months with a
// cheaper lookup of the tenancy the rent and charges from 2.1 to 1.5 ms.
// Reading the rows and writing the answer use the same budget; the production
// CPU time is checked after the deploy.
import { describe, expect, test } from 'vitest'
import type { Period as ValuePeriod } from '#/features/recurring-amounts/periods'
import { flatStatistics, type FlatStatisticsInput } from './months'
import { rentAndCharges, type TrendInput } from './trend'

const amount = (value: number, validFrom: string): ValuePeriod<number> => ({
  validFrom,
  validTo: null,
  value,
})

const months = Array.from({ length: 10 }, (_, y) => 2018 + y).flatMap((year) =>
  Array.from(
    { length: 12 },
    (_, i) => `${String(year)}-${String(i + 1).padStart(2, '0')}`,
  ),
)

const flat = (): FlatStatisticsInput & TrendInput => ({
  ownership: [
    {
      validFrom: '2016-01-01',
      validTo: '2021-06-30',
      reason: null,
      shares: [
        { userId: 'annika', share: 5000 },
        { userId: 'jussi', share: 5000 },
      ],
    },
    {
      validFrom: '2021-07-01',
      validTo: null,
      reason: 'sale',
      shares: [{ userId: 'annika', share: 10000 }],
    },
  ],
  tenancies: Array.from({ length: 5 }, (_, i) => ({
    id: `t${String(i)}`,
    tenantName: 'Aino Koski',
    validFrom: `${String(2018 + i * 2)}-01-01`,
    validTo: i === 4 ? null : `${String(2019 + i * 2)}-11-30`,
    dueDay: 5,
    occupants: [amount(2, `${String(2018 + i * 2)}-01-01`)],
    rentExceptions: ['03', '09'].map((month) => ({
      id: `one-off-${String(i)}-${month}`,
      month: `${String(2018 + i * 2)}-${month}`,
      amount: 60000,
      note: null,
    })),
    rent: [amount(89000, `${String(2018 + i * 2)}-01-01`)],
    fees: [],
  })),
  payments: months.map((month) => ({
    tenancyId: 't0',
    month,
    amount: 89000,
    paidOn: `${month}-04`,
  })),
  entries: months.flatMap((month) => [
    {
      id: `expense-${month}`,
      note: null,
      category: 'other_expense' as const,
      amount: 1500,
      date: `${month}-10`,
      improvementDeduction: null,
    },
    {
      id: `income-${month}`,
      note: null,
      category: 'other_income' as const,
      amount: 2500,
      date: `${month}-12`,
      improvementDeduction: null,
    },
  ]),
  charges: {
    exceptions: {},
    maintenance: [
      { validFrom: '2018-01-01', validTo: '2021-12-31', value: 17500 },
      amount(19617, '2022-01-01'),
    ],
    financing: [
      { id: 'r', name: 'Putkiremontti', periods: [amount(6050, '2022-01-01')] },
    ],
  },
  usageCharges: (['water', 'parking', 'sauna'] as const).map((kind) => ({
    id: kind,
    kind,
    basis: 'per_occupant' as const,
    description: null,
    periods: [amount(1200, '2018-01-01')],
  })),
})

/**
 * The limit is the plan's own. `pnpm test:coverage`, which CI runs, adds
 * Istanbul's counters to the code and makes it slower by an amount that
 * varies a lot between runners, so there the test only finds a calculation
 * that has become several times slower.
 */
const LIMIT_MS = '__VITEST_COVERAGE__' in globalThis ? 30 : 10

describe('The statistics calculation', () => {
  test('stays inside the Free plan CPU time with 10 flats and 10 years', () => {
    const flats = Array.from({ length: 10 }, flat)
    const run = () =>
      flats.map((input) => ({
        statistics: flatStatistics(
          input,
          { kind: 'owner', userId: 'annika' },
          '2027-03-15',
        ),
        trend: rentAndCharges(input, '2027-03-15'),
      }))
    const [first] = run()
    expect(first.statistics.months).toHaveLength(110)
    expect(first.trend?.from).toBe('2018-01')
    const fastest = Math.min(
      ...Array.from({ length: 10 }, () => {
        const start = performance.now()
        run()
        return performance.now() - start
      }),
    )
    console.info(
      `statistics for 10 flats and 10 years: ${fastest.toFixed(2)} ms`,
    )
    expect(fastest).toBeLessThan(LIMIT_MS)
  })
})
