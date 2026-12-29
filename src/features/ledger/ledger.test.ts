import { describe, expect, test } from 'vitest'
import type { Period as ValuePeriod } from '#/features/recurring-amounts/periods'
import {
  flatItems,
  type FlatYearInput,
  type SummaryEntry,
  type SummaryTenancy,
} from '#/features/year-summary/summary'
import { ledgerOfYear, type Ledger } from './ledger'
import { tenantNamed } from '#/test/tenants'

const TODAY = '2026-11-24'
const WHOLE = { kind: 'whole' } as const

const amount = (
  value: number,
  validFrom = '2025-01-01',
  validTo: string | null = null,
): ValuePeriod<number> => ({ validFrom, validTo, value })

const tenancy = (over: Partial<SummaryTenancy> = {}): SummaryTenancy => ({
  id: 't',
  tenants: [tenantNamed('Aino Koski')],
  validFrom: '2025-03-01',
  validTo: null,
  dueDay: 5,
  occupants: [amount(1, '2025-03-01')],
  rentExceptions: [],
  rent: [amount(89000, '2025-03-01')],
  fees: [],
  ...over,
})

const input = (over: Partial<FlatYearInput> = {}): FlatYearInput => ({
  propertyId: 'flat',
  housingCompany: { name: null, businessId: null, apartmentNumber: null },
  ownership: [
    {
      validFrom: '2024-06-01',
      validTo: null,
      reason: null,
      shares: [
        { userId: 'annika', share: 5000 },
        { userId: 'mikko', share: 5000 },
      ],
    },
  ],
  tenancies: [tenancy()],
  payments: [],
  entries: [],
  charges: { exceptions: {}, maintenance: [amount(21400)], financing: [] },
  treatments: [],
  usageCharges: [
    {
      id: 'w',
      kind: 'water',
      basis: 'per_occupant',
      description: null,
      exceptions: [],
      periods: [amount(2200)],
    },
  ],
  ...over,
})

const entry = (
  id: string,
  category: SummaryEntry['category'],
  cents: number,
  date: string,
  improvementDeduction: SummaryEntry['improvementDeduction'] = null,
): SummaryEntry => ({
  id,
  category,
  note: null,
  amount: cents,
  date,
  improvementDeduction,
})

const ledgerOf = (data: FlatYearInput, year = 2025): Ledger => {
  const { items, outside } = flatItems(data, WHOLE, year, TODAY)
  return ledgerOfYear({
    items,
    outside,
    entries: data.entries,
    tenancies: data.tenancies,
    year,
  })
}

const monthOf = (ledger: Ledger, month: string) => {
  const found = ledger.months.find((m) => m.month === month)
  if (found === undefined) {
    throw new Error(`No ${month}`)
  }
  return found
}

const march = input({
  payments: [
    { tenancyId: 't', month: '2025-03', amount: 89000, paidOn: '2025-03-03' },
  ],
})

describe('The income and costs page', () => {
  test('A month on the income and costs page', () => {
    const month = monthOf(ledgerOf(march), '2025-03')
    expect(month.rows.map((r) => [r.part, r.cents, r.computed])).toEqual([
      ['rent_payments', 89000, false],
      ['maintenance_charge', 21400, true],
      ['water', 2200, true],
    ])
    expect(month).toMatchObject({ income: 89000, costs: 23600, net: 65400 })
  })

  test('Vacant months on the income and costs page', () => {
    const ledger = ledgerOf(march)
    expect(ledger.months.map((m) => [m.month, m.vacant])).toEqual([
      ['2025-12', false],
      ['2025-11', false],
      ['2025-10', false],
      ['2025-09', false],
      ['2025-08', false],
      ['2025-07', false],
      ['2025-06', false],
      ['2025-05', false],
      ['2025-04', false],
      ['2025-03', false],
      ['2025-02', true],
      ['2025-01', true],
    ])
    expect(monthOf(ledger, '2025-01').rows.map((r) => r.part)).toEqual([
      'maintenance_charge',
      'water',
    ])
  })

  test('A rent payment from the deposit on the income and costs page', () => {
    const data = input({
      payments: [
        {
          tenancyId: 't',
          month: '2025-12',
          amount: 89000,
          paidOn: '2026-01-15',
          fromDeposit: true,
        },
      ],
    })
    const row = monthOf(ledgerOf(data, 2026), '2026-01').rows[0]
    expect(row).toMatchObject({ cents: 89000, kind: 'income' })
    expect(row.source).toMatchObject({ kind: 'payment', fromDeposit: true })
  })

  test('Each row opens its source', () => {
    const data = {
      ...march,
      entries: [entry('e1', 'insurance', 24000, '2025-05-10')],
    }
    const ledger = ledgerOf(data)
    const link = (month: string, part: string) =>
      monthOf(ledger, month).rows.find((r) => r.part === part)?.link
    expect(link('2025-03', 'rent_payments')).toEqual({
      kind: 'rent',
      tenancyId: 't',
      month: '2025-03',
    })
    expect(link('2025-05', 'insurance')).toEqual({ kind: 'entry', id: 'e1' })
    expect(link('2025-03', 'maintenance_charge')).toEqual({
      kind: 'charge',
      key: 'maintenance',
      month: '2025-03',
      year: 2025,
    })
    expect(link('2025-03', 'water')).toEqual({
      kind: 'usage_charge',
      id: 'w',
      month: '2025-03',
      year: 2025,
    })
  })
})

describe('What the income and costs page leaves out of the costs', () => {
  const financed = input({
    charges: {
      exceptions: {},
      maintenance: [amount(21400)],
      financing: [{ id: 'f', name: 'Putkiremontti', periods: [amount(6050)] }],
    },
    treatments: [
      { validFrom: '2025-01-01', validTo: null, value: 'capitalised' },
    ],
  })

  test('A capitalised financing charge on the income and costs page', () => {
    const month = monthOf(ledgerOf(financed), '2025-03')
    const row = month.rows.find((r) => r.part === 'financing_charge')
    expect(row).toMatchObject({
      cents: 6050,
      counted: false,
      mark: 'capitalised',
    })
    expect(month.costs).toBe(23600)
  })

  test('An improvement on the income and costs page', () => {
    const data = input({
      charges: { exceptions: {}, maintenance: [], financing: [] },
      usageCharges: [],
      entries: [entry('i', 'improvement', 100000, '2025-06-10', 'ten_year')],
    })
    const ledger = ledgerOf(data)
    const june = monthOf(ledger, '2025-06')
    expect(june.rows).toHaveLength(1)
    expect(june.rows[0]).toMatchObject({
      cents: 100000,
      counted: false,
      mark: 'improvement_tenths',
    })
    expect(june.costs).toBe(0)
    expect(ledger.tenths).toMatchObject([
      { entryId: 'i', tenth: 1, cents: 10000 },
    ])
  })

  test("An earlier year's improvement on the income and costs page", () => {
    const data = input({
      charges: { exceptions: {}, maintenance: [], financing: [] },
      usageCharges: [],
      entries: [entry('i', 'improvement', 100000, '2024-06-10', 'ten_year')],
    })
    const ledger = ledgerOf(data)
    expect(ledger.months).toEqual([])
    expect(ledger.tenths).toMatchObject([
      { entryId: 'i', tenth: 2, cents: 10000 },
    ])
  })

  test('An improvement added to the acquisition cost on the income and costs page', () => {
    const data = input({
      charges: { exceptions: {}, maintenance: [], financing: [] },
      usageCharges: [],
      entries: [
        entry('i', 'improvement', 100000, '2025-06-10', 'acquisition_cost'),
      ],
    })
    const ledger = ledgerOf(data)
    expect(monthOf(ledger, '2025-06').rows[0]).toMatchObject({
      cents: 100000,
      counted: false,
      mark: 'acquisition_cost',
    })
    expect(monthOf(ledger, '2025-06').costs).toBe(0)
    expect(ledger.tenths).toEqual([])
  })

  test('Deposit damage on the income and costs page', () => {
    const data = input({
      charges: { exceptions: {}, maintenance: [], financing: [] },
      usageCharges: [],
      entries: [entry('r', 'annual_repair', 30000, '2025-04-02')],
      depositReturns: [
        { tenancyId: 't', returnedOn: '2025-10-15', damageKept: 15000 },
      ],
    })
    const october = monthOf(ledgerOf(data), '2025-10')
    expect(october.rows).toMatchObject([
      { part: 'deposit_damage', cents: -15000, kind: 'cost', counted: true },
    ])
    expect(october.costs).toBe(-15000)
  })
})
