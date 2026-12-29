import { describe, expect, test } from 'vitest'
import type { Period } from '#/features/ownership/periods'
import type { Period as ValuePeriod } from '#/features/recurring-amounts/periods'
import type {
  SummaryEntry,
  SummaryTenancy,
} from '#/features/year-summary/summary'
import { amountsOf } from '#/test/statistics'
import { sideTotal } from './breakdown'
import {
  flatStatistics,
  lastFullMonth,
  windowStart,
  type FlatStatisticsInput,
  type MonthFigures,
} from './months'
import { tenantNamed } from '#/test/tenants'

const TODAY = '2027-03-15'
const ANNIKA = { kind: 'owner', userId: 'annika' } as const

const incomeOf = (month: MonthFigures) => sideTotal(month.amounts, 'income')
const costsOf = (month: MonthFigures) => sideTotal(month.amounts, 'costs')

const ownership = (...spans: [number, string, string | null][]): Period[] =>
  spans.map(([share, validFrom, validTo]) => ({
    validFrom,
    validTo,
    reason: null,
    shares: [{ userId: 'annika', share }],
  }))

const amount = (
  value: number,
  validFrom = '2020-01-01',
  validTo: string | null = null,
): ValuePeriod<number> => ({ validFrom, validTo, value })

const input = (
  over: Partial<FlatStatisticsInput> = {},
): FlatStatisticsInput => ({
  ownership: ownership([10000, '2015-01-01', null]),
  tenancies: [],
  payments: [],
  entries: [],
  charges: { exceptions: {}, maintenance: [], financing: [] },
  usageCharges: [],
  ...over,
})

const tenancy = (over: Partial<SummaryTenancy> = {}): SummaryTenancy => ({
  id: 't',
  tenants: [tenantNamed('Aino Koski')],
  validFrom: '2020-01-01',
  validTo: null,
  dueDay: 5,
  occupants: [amount(1)],
  rentExceptions: [],
  rent: [amount(89000)],
  fees: [],
  ...over,
})

const payment = (month: string, cents = 89000, paidOn = `${month}-03`) => ({
  tenancyId: 't',
  month,
  amount: cents,
  paidOn,
})

const entry = (over: Partial<SummaryEntry>): SummaryEntry => ({
  id: 'e',
  category: 'other_expense',
  note: null,
  amount: 1000,
  date: '2026-06-10',
  improvementDeduction: null,
  ...over,
})

const maintenance = (cents: number, from = '2020-01-01') => ({
  exceptions: {},
  maintenance: [amount(cents, from)],
  financing: [],
})

describe('The months counted', () => {
  test('the latest full month is the one before the current month', () => {
    expect(lastFullMonth('2027-03-15')).toBe('2027-02')
    expect(lastFullMonth('2027-01-01')).toBe('2026-12')
  })

  test('the statistics go back to January nine years before this year', () => {
    expect(windowStart('2027-03-15')).toBe('2018-01')
  })
})

describe("The start of a flat's statistics", () => {
  test("Charges before the first rent payment don't count", () => {
    const stats = flatStatistics(
      input({
        tenancies: [tenancy()],
        payments: [payment('2026-11')],
        charges: maintenance(20000, '2022-01-01'),
      }),
      ANNIKA,
      '2026-12-31',
    )
    expect(stats.start).toBe('2026-11')
    expect(stats.months).toHaveLength(1)
    // The year 2026 counts November's charge only: December is not over.
    expect(costsOf(stats.months[0])).toBe(20000)
    const sameWithDecember = flatStatistics(
      input({
        tenancies: [tenancy()],
        payments: [payment('2026-11')],
        charges: maintenance(20000, '2022-01-01'),
      }),
      ANNIKA,
      '2027-01-10',
    )
    expect(sameWithDecember.months.map(costsOf)).toEqual([20000, 20000])
  })

  test("An old improvement doesn't start the statistics", () => {
    const stats = flatStatistics(
      input({
        tenancies: [tenancy()],
        payments: [payment('2026-11')],
        entries: [
          entry({
            category: 'improvement',
            amount: 800000,
            date: '2019-05-10',
            improvementDeduction: 'ten_year',
          }),
        ],
      }),
      ANNIKA,
      TODAY,
    )
    expect(stats.start).toBe('2026-11')
    expect(stats.months.every((m) => costsOf(m) === 0)).toBe(true)
  })

  test('An expense before the first tenancy starts the statistics', () => {
    const stats = flatStatistics(
      input({
        tenancies: [tenancy({ validFrom: '2026-04-01' })],
        payments: [payment('2026-04')],
        entries: [
          entry({
            category: 'annual_repair',
            amount: 120000,
            date: '2026-02-14',
          }),
        ],
      }),
      ANNIKA,
      TODAY,
    )
    expect(stats.start).toBe('2026-02')
    expect(costsOf(stats.months[0])).toBe(120000)
  })

  test("A buyer's statistics start from their share", () => {
    const months = Array.from({ length: 15 }, (_, i) =>
      i < 12
        ? `2025-${String(i + 1).padStart(2, '0')}`
        : `2026-0${String(i - 11)}`,
    )
    const stats = flatStatistics(
      input({
        ownership: ownership([10000, '2026-03-01', null]),
        tenancies: [tenancy()],
        payments: months.map((month) => payment(month)),
      }),
      ANNIKA,
      TODAY,
    )
    expect(stats.start).toBe('2026-03')
  })

  test('At most ten calendar years', () => {
    const stats = flatStatistics(
      input({
        tenancies: [tenancy({ validFrom: '2015-01-01' })],
        payments: [payment('2015-01')],
      }),
      ANNIKA,
      TODAY,
    )
    expect(stats.start).toBe('2018-01')
    expect(stats.months).toHaveLength(110)
  })

  test('nothing recorded gives no start', () => {
    expect(flatStatistics(input(), ANNIKA, TODAY)).toEqual({
      start: null,
      months: [],
    })
  })

  test('a first record in the current month has no full month yet', () => {
    const stats = flatStatistics(
      input({ payments: [payment('2027-03')] }),
      ANNIKA,
      TODAY,
    )
    expect(stats.start).toBeNull()
  })

  test('the start depends on whose share it is', () => {
    const both: Period[] = [
      {
        validFrom: '2015-01-01',
        validTo: '2026-02-28',
        reason: null,
        shares: [{ userId: 'jussi', share: 10000 }],
      },
      {
        validFrom: '2026-03-01',
        validTo: null,
        reason: 'sale',
        shares: [{ userId: 'annika', share: 10000 }],
      },
    ]
    const flat = input({
      ownership: both,
      payments: [payment('2026-01'), payment('2026-04')],
    })
    expect(flatStatistics(flat, ANNIKA, TODAY).start).toBe('2026-04')
    expect(
      flatStatistics(flat, { kind: 'owner', userId: 'jussi' }, TODAY).start,
    ).toBe('2026-01')
    expect(flatStatistics(flat, { kind: 'whole' }, TODAY).start).toBe('2026-01')
  })
})

describe('The net result of a month', () => {
  const february = (over: Partial<FlatStatisticsInput> = {}) =>
    flatStatistics(
      input({
        tenancies: [tenancy({ validFrom: '2027-01-01' })],
        payments: [payment('2027-02', 89000, '2027-01-29')],
        charges: {
          exceptions: {},
          maintenance: [amount(20000)],
          financing: [{ id: 'f', name: null, periods: [amount(6000)] }],
        },
        ...over,
      }),
      ANNIKA,
      TODAY,
    )

  test('Rent counts in the month it is for', () => {
    const stats = february()
    expect(stats.start).toBe('2027-02')
    expect(stats.months).toEqual([
      {
        amounts: amountsOf({
          rent_payments: 89000,
          maintenance_charge: 20000,
          financing_charges: 6000,
        }),
        days: 28,
        occupied: 28,
      },
    ])
  })

  test('An improvement counts in full in its month', () => {
    const stats = february({
      entries: [
        entry({
          category: 'improvement',
          amount: 300000,
          date: '2027-02-10',
          improvementDeduction: 'ten_year',
        }),
      ],
    })
    const month = stats.months[0]
    expect(incomeOf(month) - costsOf(month)).toBe(-237000)
  })

  test('The share on the payment date', () => {
    const stats = february({
      ownership: ownership(
        [5000, '2015-01-01', '2027-01-31'],
        [10000, '2027-02-01', null],
      ),
    })
    // Paid on 29 January at 50 %; the charge on 1 February at 100 %.
    expect(incomeOf(stats.months[0])).toBe(44500)
    expect(costsOf(stats.months[0])).toBe(26000)
  })

  test('Damage kept from a deposit is income', () => {
    const stats = flatStatistics(
      input({
        tenancies: [tenancy({ validFrom: '2026-12-01' })],
        payments: [
          // Rent kept from the deposit, recorded with the return.
          payment('2027-01', 89000, '2027-02-10'),
          payment('2026-12'),
        ],
        depositReturns: [
          { tenancyId: 't', returnedOn: '2027-02-10', damageKept: 20000 },
        ],
      }),
      ANNIKA,
      TODAY,
    )
    expect(stats.months.map(incomeOf)).toEqual([
      89000, // 2026-12
      89000, // 2027-01
      20000, // 2027-02
    ])
  })

  test('The current month is left out', () => {
    const stats = flatStatistics(
      input({
        payments: [payment('2027-02'), payment('2027-03'), payment('2027-04')],
      }),
      ANNIKA,
      TODAY,
    )
    expect(stats.months).toHaveLength(1)
    expect(stats.start).toBe('2027-02')
  })

  test('A month is rounded once', () => {
    const stats = flatStatistics(
      input({
        ownership: ownership([3333, '2015-01-01', null]),
        entries: [
          entry({
            category: 'other_income',
            amount: 44500,
            date: '2027-02-05',
          }),
          entry({
            category: 'other_income',
            amount: 44500,
            date: '2027-02-20',
          }),
        ],
      }),
      ANNIKA,
      TODAY,
    )
    expect(incomeOf(stats.months[0])).toBe(29664)
  })

  test('usage charges and expense entries are costs', () => {
    const stats = flatStatistics(
      input({
        tenancies: [tenancy({ validFrom: '2027-01-01' })],
        payments: [payment('2027-02')],
        usageCharges: [
          {
            id: 'u',
            kind: 'water',
            basis: 'per_occupant',
            description: null,
            exceptions: [],
            periods: [amount(1200)],
          },
        ],
        entries: [entry({ amount: 5000, date: '2027-02-12' })],
      }),
      ANNIKA,
      TODAY,
    )
    expect(costsOf(stats.months[0])).toBe(6200)
  })

  test('The categories add up to the costs', () => {
    const month = february({
      ownership: ownership([3333, '2015-01-01', null]),
      charges: {
        exceptions: {},
        maintenance: [amount(10050)],
        financing: [{ id: 'f', name: null, periods: [amount(10050)] }],
      },
    }).months[0]
    expect(month.amounts).toEqual(
      amountsOf({
        rent_payments: 29664,
        maintenance_charge: 3350,
        financing_charges: 3350,
      }),
    )
    expect(costsOf(month)).toBe(6700)
  })

  test('One-off amounts in the net result', () => {
    // The one-off rent shows in what was paid; the charge comes as such.
    const month = february({
      payments: [payment('2027-02', 60000)],
      charges: {
        exceptions: {
          maintenance: [
            { id: 'x', month: '2027-02', amount: 35000, note: null },
          ],
        },
        maintenance: [amount(20000)],
        financing: [],
      },
    }).months[0]
    expect(incomeOf(month)).toBe(60000)
    expect(costsOf(month)).toBe(35000)
    expect(incomeOf(month) - costsOf(month)).toBe(25000)
  })
})

describe('Income and costs by category', () => {
  test('Financing charges together', () => {
    const stats = flatStatistics(
      input({
        payments: [payment('2027-02')],
        charges: {
          exceptions: {},
          maintenance: [],
          financing: [
            { id: 'p', name: 'Putkiremontti', periods: [amount(6000)] },
            { id: 'j', name: 'Julkisivu', periods: [amount(4000)] },
          ],
        },
      }),
      ANNIKA,
      TODAY,
    )
    expect(stats.months[0].amounts).toEqual(
      amountsOf({ rent_payments: 89000, financing_charges: 10000 }),
    )
  })

  test('Other income and other costs', () => {
    const february = (
      category: SummaryEntry['category'],
      cents: number,
    ): SummaryEntry => entry({ category, amount: cents, date: '2027-02-12' })
    const stats = flatStatistics(
      input({
        entries: [
          february('tenant_water_charge', 2200),
          february('other_income', 5000),
          february('water_charge', 3000),
          february('other_expense', 1000),
        ],
        depositReturns: [
          { tenancyId: 't', returnedOn: '2027-02-10', damageKept: 20000 },
        ],
      }),
      ANNIKA,
      TODAY,
    )
    expect(stats.months[0].amounts).toEqual(
      amountsOf({ other_income: 27200, other_costs: 4000 }),
    )
  })

  test('A one-off charge by category', () => {
    const stats = flatStatistics(
      input({
        payments: [payment('2026-10')],
        charges: {
          exceptions: {
            maintenance: [
              { id: 'x', month: '2026-11', amount: 35000, note: null },
            ],
          },
          maintenance: [amount(20000)],
          financing: [],
        },
      }),
      ANNIKA,
      '2027-01-15',
    )
    expect(stats.months.map((month) => month.amounts)).toEqual([
      amountsOf({ rent_payments: 89000, maintenance_charge: 20000 }),
      amountsOf({ maintenance_charge: 35000 }),
      amountsOf({ maintenance_charge: 20000 }),
    ])
  })

  test('a one-off financing charge replaces the usual one, 0 € included', () => {
    const stats = flatStatistics(
      input({
        payments: [payment('2027-02')],
        charges: {
          exceptions: {
            f: [{ id: 'x', month: '2027-02', amount: 0, note: null }],
          },
          maintenance: [amount(20000)],
          financing: [{ id: 'f', name: null, periods: [amount(6000)] }],
        },
      }),
      ANNIKA,
      TODAY,
    )
    expect(stats.months[0].amounts).toEqual(
      amountsOf({ rent_payments: 89000, maintenance_charge: 20000 }),
    )
  })

  test('repairs, improvements and usage charges are apart', () => {
    const stats = flatStatistics(
      input({
        entries: [
          entry({
            category: 'annual_repair',
            amount: 12000,
            date: '2027-02-05',
          }),
          entry({
            category: 'improvement',
            amount: 300000,
            date: '2027-02-10',
            improvementDeduction: 'ten_year',
          }),
          entry({ category: 'insurance', amount: 1500, date: '2027-02-11' }),
        ],
        usageCharges: [
          {
            id: 'u',
            kind: 'parking',
            basis: 'fixed',
            description: null,
            exceptions: [],
            periods: [amount(2500)],
          },
        ],
      }),
      ANNIKA,
      TODAY,
    )
    expect(stats.months[0].amounts).toEqual(
      amountsOf({
        usage_charges: 2500,
        annual_repairs: 12000,
        improvements: 300000,
        other_costs: 1500,
      }),
    )
  })
})

describe('The days behind the occupancy rate', () => {
  const sum = (stats: ReturnType<typeof flatStatistics>) => ({
    days: stats.months.reduce((total, m) => total + m.days, 0),
    occupied: stats.months.reduce((total, m) => total + m.occupied, 0),
  })

  test('A vacancy between two tenancies', () => {
    const stats = flatStatistics(
      input({
        tenancies: [
          tenancy({ id: 'a', validFrom: '2025-01-01', validTo: '2026-08-31' }),
          tenancy({ id: 'b', validFrom: '2026-10-01' }),
        ],
        payments: [payment('2025-01')],
      }),
      ANNIKA,
      TODAY,
    )
    const latest = stats.months.slice(-12)
    expect(latest.reduce((total, m) => total + m.days, 0)).toBe(365)
    expect(latest.reduce((total, m) => total + m.occupied, 0)).toBe(335)
  })

  test("Days before the first tenancy don't count", () => {
    const stats = flatStatistics(
      input({
        tenancies: [tenancy({ validFrom: '2026-04-10' })],
        entries: [
          entry({
            category: 'annual_repair',
            amount: 120000,
            date: '2026-02-14',
          }),
        ],
      }),
      ANNIKA,
      TODAY,
    )
    expect(stats.start).toBe('2026-02')
    const { days, occupied } = sum(stats)
    expect(occupied).toBe(days)
    // 10 April to 28 February 2027.
    expect(days).toBe(325)
  })

  test('Two tenancies on one day count the day once', () => {
    const stats = flatStatistics(
      input({
        tenancies: [
          tenancy({ id: 'a', validFrom: '2027-01-01', validTo: '2027-01-20' }),
          tenancy({ id: 'b', validFrom: '2027-01-15' }),
        ],
        payments: [payment('2027-01')],
      }),
      ANNIKA,
      TODAY,
    )
    expect(sum(stats)).toEqual({ days: 59, occupied: 59 })
  })

  test('days without a share are not counted', () => {
    const stats = flatStatistics(
      input({
        ownership: ownership([10000, '2027-01-11', '2027-02-14']),
        tenancies: [tenancy({ validFrom: '2020-01-01' })],
        payments: [payment('2027-01', 89000, '2027-01-12')],
      }),
      ANNIKA,
      TODAY,
    )
    // 11 January to 14 February, 35 days, all let.
    expect(sum(stats)).toEqual({ days: 35, occupied: 35 })
  })

  test('a flat without tenancies has no days', () => {
    const stats = flatStatistics(
      input({ payments: [payment('2027-01')] }),
      ANNIKA,
      TODAY,
    )
    expect(sum(stats)).toEqual({ days: 0, occupied: 0 })
  })
})
