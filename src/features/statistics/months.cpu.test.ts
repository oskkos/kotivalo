// The Workers Free plan allows 10 ms of CPU time per request (openspec:
// add-statistics, design 4). Workers tests can't measure it: workerd's clock
// stands still while code runs. This measures the calculation in Node (V8,
// like workerd) with 10 flats and 10 years of payments, entries and charges,
// on the fastest of ten runs, as `summary.cpu.test.ts` does. The figures
// Measured on a laptop (2026-12-16): 5.2 ms, down from about 10 ms when the
// days were counted with date strings (`daysBetween`); the limit is the
// assertion, on the fastest of ten runs, to stay stable on slower CI runners.
// The aim is under 5 ms, because reading the rows and writing the answer use
// the same budget; the production CPU time is checked after the deploy.
import { describe, expect, test } from 'vitest'
import type { Period as ValuePeriod } from '#/features/recurring-amounts/periods'
import { flatStatistics, type FlatStatisticsInput } from './months'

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

const flat = (): FlatStatisticsInput => ({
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
    rentExceptions: [],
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
  treatments: [
    { validFrom: '2018-01-01', validTo: null, value: 'income_recognised' },
  ],
  usageCharges: (['water', 'parking', 'sauna'] as const).map((kind) => ({
    id: kind,
    kind,
    basis: 'per_occupant' as const,
    description: null,
    periods: [amount(1200, '2018-01-01')],
  })),
})

describe('The statistics calculation', () => {
  test('stays inside the Free plan CPU time with 10 flats and 10 years', () => {
    const flats = Array.from({ length: 10 }, flat)
    const run = () =>
      flats.map((input) =>
        flatStatistics(
          input,
          { kind: 'owner', userId: 'annika' },
          '2027-03-15',
        ),
      )
    expect(run()[0]?.months).toHaveLength(110)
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
    expect(fastest).toBeLessThan(10)
  })
})
