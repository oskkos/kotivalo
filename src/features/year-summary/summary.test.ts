import { describe, expect, test } from 'vitest'
import type { Period } from '#/features/ownership/periods'
import type { Period as ValuePeriod } from '#/features/recurring-amounts/periods'
import type { FinancingTreatment } from '#/server/db/schema'
import {
  clampYear,
  flatItems,
  flatYear,
  openingYear,
  summaryYears,
  type FlatYearInput,
  type SummaryEntry,
  type SummaryTenancy,
} from './summary'
import { tenantNames } from '#/lib/tenant-names'
import { tenantNamed } from '#/test/tenants'

const TODAY = '2026-11-25'

/** The user's ownership as periods: `[share, from, to]` each. */
const ownership = (...spans: [number, string, string | null][]): Period[] =>
  spans.map(([share, validFrom, validTo]) => ({
    validFrom,
    validTo,
    reason: null,
    shares: [{ userId: 'annika', share }],
  }))

const always = (share: number) => ownership([share, '2024-01-01', null])

const amount = (
  value: number,
  validFrom = '2024-01-01',
  validTo: string | null = null,
): ValuePeriod<number> => ({ validFrom, validTo, value })

const input = (over: Partial<FlatYearInput> = {}): FlatYearInput => ({
  propertyId: 'flat',
  housingCompany: {
    name: 'As Oy Kuusikuja',
    businessId: '0112038-9',
    apartmentNumber: 'B 12',
  },
  ownership: always(10000),
  tenancies: [],
  payments: [],
  entries: [],
  charges: { exceptions: {}, maintenance: [], financing: [] },
  treatments: [],
  usageCharges: [],
  ...over,
})

const tenancy = (over: Partial<SummaryTenancy> = {}): SummaryTenancy => ({
  id: 't',
  tenants: [tenantNamed('Aino Koski')],
  validFrom: '2025-01-01',
  validTo: null,
  dueDay: 5,
  occupants: [],
  rentExceptions: [],
  rent: [amount(89000, '2025-01-01')],
  fees: [],
  ...over,
})

const treatment = (
  value: FinancingTreatment,
  validFrom: string,
  validTo: string | null = null,
): ValuePeriod<FinancingTreatment> => ({ validFrom, validTo, value })

const payment = (month: string, amountCents: number, paidOn: string) => ({
  tenancyId: 't',
  month,
  amount: amountCents,
  paidOn,
})

const entry = (
  category: SummaryEntry['category'],
  amountCents: number,
  date: string,
): SummaryEntry => ({
  id: `entry-${date}`,
  category,
  note: null,
  amount: amountCents,
  date,
  improvementDeduction: null,
})

const improvement = (
  amountCents: number,
  date: string,
  improvementDeduction: SummaryEntry['improvementDeduction'],
): SummaryEntry => ({
  ...entry('improvement', amountCents, date),
  improvementDeduction,
})

const rentIn2025 = (paidOnDay = '04') =>
  Array.from({ length: 11 }, (_, i) => {
    const month = `2025-${String(i + 1).padStart(2, '0')}`
    return payment(month, 89000, `${month}-${paidOnDay}`)
  })

const ANNIKA = { kind: 'owner', userId: 'annika' } as const

const year = (data: FlatYearInput, y = 2025, today = TODAY) =>
  flatYear(data, ANNIKA, y, today)

describe('Form 7H rows of the own share', () => {
  test('Rent counts in the year it was paid', () => {
    const data = input({
      payments: [...rentIn2025(), payment('2025-12', 89000, '2026-01-02')],
    })
    expect(year(data).rows['2.1'].cents).toBe(979000)
    expect(year(data, 2026).rows['2.1'].cents).toBe(89000)
  })

  test('Income entries add to the rent', () => {
    const data = input({
      payments: rentIn2025(),
      entries: [entry('other_income', 12000, '2025-05-10')],
    })
    expect(year(data).rows['2.1']).toEqual({
      cents: 991000,
      parts: [
        { key: 'rent_payments', cents: 979000 },
        { key: 'other_income', cents: 12000 },
      ],
    })
  })

  test('Maintenance charges and water in row 2.2', () => {
    const data = input({
      ownership: always(5000),
      charges: { exceptions: {}, maintenance: [amount(19617)], financing: [] },
      usageCharges: [
        {
          id: 'w',
          kind: 'water',
          basis: 'per_occupant',
          description: null,
          exceptions: [],
          periods: [amount(2017)],
        },
      ],
      entries: [entry('water_charge', 3600, '2025-06-15')],
    })
    expect(year(data).rows['2.2']).toEqual({
      cents: 131604,
      parts: [
        { key: 'maintenance_charge', cents: 117702 },
        { key: 'water', cents: 12102 },
        { key: 'water_charge', cents: 1800 },
      ],
    })
  })

  test('row 2.2 with a one-off month', () => {
    const data = input({
      ownership: always(5000),
      charges: {
        exceptions: {
          maintenance: [{ id: 'e', month: '2025-03', amount: 0, note: null }],
        },
        maintenance: [amount(20000)],
        financing: [],
      },
    })
    expect(year(data).rows['2.2']).toEqual({
      cents: 110000,
      parts: [{ key: 'maintenance_charge', cents: 110000 }],
    })
  })

  test('An income-recognised financing charge in row 2.3', () => {
    const data = input({
      ownership: always(5000),
      charges: {
        exceptions: {},
        maintenance: [],
        financing: [
          {
            id: 'f',
            name: 'Putkiremontti',
            periods: [amount(6050, '2025-01-01')],
          },
        ],
      },
      treatments: [treatment('income_recognised', '2025-01-01')],
    })
    expect(year(data).rows['2.3'].cents).toBe(36300)
  })

  test('A treatment change during the year', () => {
    const data = input({
      ownership: always(5000),
      charges: {
        exceptions: {},
        maintenance: [],
        financing: [
          {
            id: 'f',
            name: 'Putkiremontti',
            periods: [amount(6050, '2025-01-01')],
          },
        ],
      },
      treatments: [
        treatment('capitalised', '2025-01-01', '2025-06-30'),
        treatment('income_recognised', '2025-07-01'),
      ],
    })
    const result = year(data)
    expect(result.rows['2.3'].cents).toBe(18150)
    expect(result.outside.capitalised).toBe(18150)
  })

  test('Entries in rows 2.4 and 2.5', () => {
    const data = input({
      ownership: always(5000),
      entries: [
        entry('annual_repair', 134200, '2025-03-10'),
        entry('insurance', 18600, '2025-04-01'),
      ],
      usageCharges: [
        {
          id: 'p',
          kind: 'parking',
          basis: 'fixed',
          description: null,
          exceptions: [],
          periods: [amount(1200)],
        },
      ],
    })
    const result = year(data)
    expect(result.rows['2.4'].cents).toBe(67100)
    expect(result.rows['2.5']).toEqual({
      cents: 16500,
      parts: [
        { key: 'insurance', cents: 9300 },
        { key: 'parking', cents: 7200 },
      ],
    })
  })

  test('Damage kept from a deposit lowers row 2.4', () => {
    const data = input({
      ownership: always(5000),
      entries: [entry('annual_repair', 60000, '2027-01-20')],
      depositReturns: [
        { tenancyId: 't', returnedOn: '2027-01-15', damageKept: 20000 },
      ],
    })
    expect(year(data, 2027, '2027-06-01').rows['2.4']).toEqual({
      cents: 20000,
      parts: [
        { key: 'annual_repair', cents: 30000 },
        { key: 'deposit_damage', cents: -10000 },
      ],
    })
  })

  test('Damage compensation over the repairs leaves row 2.4 at 0', () => {
    const data = input({
      entries: [entry('annual_repair', 15000, '2027-03-01')],
      depositReturns: [
        { tenancyId: 't', returnedOn: '2027-01-15', damageKept: 20000 },
      ],
    })
    expect(year(data, 2027, '2027-06-01').rows['2.4']).toEqual({
      cents: 0,
      parts: [
        { key: 'annual_repair', cents: 15000 },
        { key: 'deposit_damage', cents: -15000 },
      ],
    })
  })

  test('a return of another year or without repairs changes no row', () => {
    const data = input({
      entries: [entry('annual_repair', 15000, '2027-03-01')],
      depositReturns: [
        { tenancyId: 't', returnedOn: '2026-12-20', damageKept: 20000 },
      ],
    })
    const result = year(data, 2027, '2027-06-01')
    expect(result.rows['2.4'].cents).toBe(15000)
    expect(result.outside.depositDamage).toBe(0)
    const none = year(
      input({
        depositReturns: [
          { tenancyId: 't', returnedOn: '2027-01-15', damageKept: 20000 },
        ],
      }),
      2027,
      '2027-06-01',
    )
    expect(none.rows['2.4']).toEqual({ cents: 0, parts: [] })
    expect(none.outside.depositDamage).toBe(20000)
  })

  test('A tenth of an improvement in row 2.5', () => {
    const data = input({
      ownership: always(5000),
      entries: [
        entry('insurance', 18600, '2025-03-01'),
        improvement(1200000, '2024-09-15', 'ten_year'),
      ],
    })
    expect(year(data).rows['2.5']).toEqual({
      cents: 69300,
      parts: [
        { key: 'insurance', cents: 9300 },
        { key: 'improvement_tenths', cents: 60000 },
      ],
    })
  })

  test('The current year counts the months so far', () => {
    const data = input({
      charges: {
        exceptions: {},
        maintenance: [amount(20000, '2026-01-01')],
        financing: [],
      },
    })
    expect(year(data, 2026, '2026-11-25').rows['2.2'].cents).toBe(220000)
  })
})

describe('Shares on the cash basis', () => {
  test('A share change during the year', () => {
    const monthly = Array.from({ length: 12 }, (_, i) => {
      const month = `2025-${String(i + 1).padStart(2, '0')}`
      return payment(month, 75000, `${month}-03`)
    })
    const data = input({
      ownership: ownership(
        [5000, '2024-01-01', '2025-06-30'],
        [10000, '2025-07-01', null],
      ),
      payments: monthly,
      charges: { exceptions: {}, maintenance: [amount(15400)], financing: [] },
    })
    const result = year(data)
    expect(result.rows['2.1'].cents).toBe(675000)
    expect(result.rows['2.2'].parts).toEqual([
      { key: 'maintenance_charge', cents: 138600 },
    ])
  })

  test('A charge month follows its first day', () => {
    const shares = ownership(
      [5000, '2024-01-01', '2025-07-14'],
      [10000, '2025-07-15', null],
    )
    const only = (month: string) =>
      input({
        ownership: shares,
        charges: {
          exceptions: {},
          maintenance: [amount(15400, `${month}-01`, `${month}-28`)],
          financing: [],
        },
      })
    expect(year(only('2025-07')).rows['2.2'].cents).toBe(7700)
    expect(year(only('2025-08')).rows['2.2'].cents).toBe(15400)
  })

  test('A deposit return counts at the share on its date', () => {
    const data = input({
      ownership: ownership(
        [5000, '2024-01-01', '2027-01-31'],
        [10000, '2027-02-01', null],
      ),
      entries: [entry('annual_repair', 80000, '2027-03-01')],
      depositReturns: [
        { tenancyId: 't', returnedOn: '2027-01-15', damageKept: 20000 },
      ],
    })
    expect(
      year(data, 2027, '2027-06-01').rows['2.4'].parts.find(
        (part) => part.key === 'deposit_damage',
      )?.cents,
    ).toBe(-10000)
  })

  test('a part without a divisor rounds half up as before', () => {
    const data = input({
      ownership: always(5000),
      entries: [entry('insurance', 1, '2025-03-01')],
    })
    // 1 × 5000 ÷ 10000 = 0.5, up to 1.
    expect(year(data).rows['2.5'].cents).toBe(1)
  })

  test('Rounding a part once', () => {
    const data = input({
      ownership: always(3333),
      payments: [
        payment('2025-01', 89000, '2025-01-04'),
        payment('2025-02', 89000, '2025-02-04'),
        payment('2025-03', 89000, '2025-03-04'),
      ],
    })
    expect(year(data).rows['2.1'].parts).toEqual([
      { key: 'rent_payments', cents: 88991 },
    ])
  })
})

describe('Rent kept from the deposit', () => {
  test('The rent kept counts in the year of the return', () => {
    const data = input({
      payments: [payment('2026-12', 30000, '2027-01-15')],
    })
    expect(year(data, 2027, '2027-06-01').rows['2.1'].cents).toBe(30000)
    expect(year(data, 2026, '2027-06-01').rows['2.1'].cents).toBe(0)
  })
})

describe('The Not on form 7H card', () => {
  test('Damage compensation over the repairs is shown', () => {
    const data = input({
      entries: [entry('annual_repair', 15000, '2027-03-01')],
      depositReturns: [
        { tenancyId: 't', returnedOn: '2027-04-01', damageKept: 20000 },
      ],
    })
    const result = year(data, 2027, '2027-06-01')
    expect(result.outside.depositDamage).toBe(5000)
    expect(result.rows['2.4'].cents).toBe(0)
  })

  test('Capitalised financing charges', () => {
    const data = input({
      ownership: always(5000),
      charges: {
        exceptions: {},
        maintenance: [],
        financing: [
          { id: 'f', name: null, periods: [amount(7883, '2025-01-01')] },
        ],
      },
      treatments: [treatment('capitalised', '2025-01-01')],
    })
    const result = year(data)
    expect(result.outside.capitalised).toBe(47298)
    expect(result.rows['2.3'].cents).toBe(0)
  })

  test('An improvement added to the acquisition cost', () => {
    const data = input({
      ownership: always(5000),
      entries: [improvement(120000, '2025-04-02', 'acquisition_cost')],
    })
    const result = year(data)
    expect(result.outside.improvements).toBe(60000)
    expect(result.outside.improvementRemainder).toBe(0)
    expect(Object.values(result.rows).map((row) => row.cents)).toEqual([
      0, 0, 0, 0, 0,
    ])
  })

  test('An improvement deducted in tenths is not on the card', () => {
    const data = input({
      ownership: always(5000),
      entries: [improvement(120000, '2025-04-02', 'ten_year')],
    })
    const result = year(data)
    expect(result.outside.improvements).toBe(0)
    expect(result.outside.improvementRemainder).toBe(0)
    expect(result.rows['2.5'].parts).toEqual([
      { key: 'improvement_tenths', cents: 6000 },
    ])
  })
})

describe('The year the summary opens on', () => {
  const owned = ownership([10000, '2024-05-01', null])

  test('In spring the previous year opens', () => {
    const years = summaryYears(owned, ANNIKA, '2026-03-15')
    expect(years).toEqual([2024, 2025, 2026])
    expect(openingYear(years, '2026-03-15')).toBe(2025)
  })

  test('From July the current year opens', () => {
    const years = summaryYears(owned, ANNIKA, '2026-07-01')
    expect(openingYear(years, '2026-07-01')).toBe(2026)
  })

  test('A first share this year', () => {
    const years = summaryYears(
      ownership([10000, '2026-02-01', null]),
      ANNIKA,
      '2026-03-15',
    )
    expect(years).toEqual([2026])
    expect(openingYear(years, '2026-03-15')).toBe(2026)
  })

  test('A year outside the range opens the nearest year', () => {
    expect(clampYear([2024, 2025, 2026], 2020)).toBe(2024)
    expect(clampYear([2024, 2025, 2026], 2031)).toBe(2026)
    expect(clampYear([], 2025)).toBe(2025)
  })
})

describe('Flats in the year summary', () => {
  test('An archived flat is included', () => {
    const data = input({ ownership: ownership([5000, '2024-03-01', null]) })
    expect(year(data).included).toBe(true)
  })

  test('A share starting during the year', () => {
    const data = input({ ownership: ownership([5000, '2025-10-01', null]) })
    expect(year(data, 2025).included).toBe(true)
    expect(year(data, 2024).included).toBe(false)
  })

  test('A share ended during the year', () => {
    const data = input({
      ownership: ownership(
        [5000, '2024-01-01', '2025-06-30'],
        [0, '2025-07-01', null],
      ),
    })
    expect(year(data, 2025).included).toBe(true)
    expect(year(data, 2026).included).toBe(false)
  })

  test('A share of 0 all year is not included', () => {
    expect(year(input({ ownership: always(0) })).included).toBe(false)
  })

  test('A share starting after today is not included', () => {
    const data = input({ ownership: ownership([5000, '2026-12-01', null]) })
    expect(year(data, 2026, '2026-11-25').included).toBe(false)
  })
})

describe('Flat details for form 7H', () => {
  test('Missing housing company details', () => {
    const data = input({
      housingCompany: { name: null, businessId: null, apartmentNumber: null },
    })
    const result = year(data)
    expect(result.details).toMatchObject({
      name: null,
      businessId: null,
      apartmentNumber: null,
    })
    expect(result.checks).toContainEqual({
      kind: 'details_missing',
      missing: ['name', 'business_id', 'apartment_number'],
    })
  })

  test('One tenancy for part of the year', () => {
    const data = input({
      tenancies: [
        tenancy({
          tenants: [tenantNamed('Mikko Laine')],
          validTo: '2025-09-30',
        }),
      ],
    })
    expect(year(data).details).toMatchObject({
      tenant: { kind: 'one', name: 'Mikko Laine' },
      period: { from: '2025-01-01', to: '2025-09-30' },
    })
  })

  test('Several tenancies in the year', () => {
    const data = input({
      tenancies: [
        tenancy({ id: 'a', validTo: '2025-05-31' }),
        tenancy({
          id: 'b',
          tenants: [tenantNamed('Mikko Laine')],
          validFrom: '2025-06-15',
        }),
      ],
    })
    expect(year(data).details).toMatchObject({
      tenant: { kind: 'several' },
      period: { from: '2025-01-01', to: '2025-12-31' },
    })
  })

  test("Two tenants in the year's only tenancy", () => {
    const data = input({
      tenancies: [
        tenancy({
          tenants: [tenantNamed('Aino Koski'), tenantNamed('Mikko Lehtinen')],
          validTo: '2025-09-30',
        }),
      ],
    })
    const { details } = year(data)
    expect(details).toMatchObject({
      tenant: { kind: 'several' },
      period: { from: '2025-01-01', to: '2025-09-30' },
    })
    // The PDF's list of tenancies still names everyone.
    expect(details.tenancies).toEqual([
      {
        name: 'Aino Koski ja Mikko Lehtinen',
        from: '2025-01-01',
        to: '2025-09-30',
      },
    ])
  })

  test('No tenancy in the year', () => {
    const data = input({ tenancies: [tenancy({ validFrom: '2026-02-01' })] })
    expect(year(data).details).toMatchObject({
      tenant: { kind: 'none' },
      period: null,
    })
  })

  test('A tenancy starting after today is not counted in the current year', () => {
    const data = input({ tenancies: [tenancy({ validFrom: '2026-12-01' })] })
    expect(year(data, 2026, '2026-11-25').details.tenant).toEqual({
      kind: 'none',
    })
  })

  test('Every tenancy of the year', () => {
    const data = input({
      tenancies: [
        tenancy({
          id: 'b',
          tenants: [tenantNamed('Pekka Laine')],
          validFrom: '2025-10-01',
        }),
        tenancy({
          id: 'a',
          tenants: [tenantNamed('Aino Koski')],
          validFrom: '2024-03-15',
          validTo: '2025-08-31',
        }),
      ],
    })
    expect(year(data).details.tenancies).toEqual([
      { name: 'Aino Koski', from: '2025-01-01', to: '2025-08-31' },
      { name: 'Pekka Laine', from: '2025-10-01', to: '2025-12-31' },
    ])
  })

  test('A tenancy starting after today is not listed', () => {
    const data = input({
      tenancies: [
        tenancy({
          id: 'a',
          tenants: [tenantNamed('Aino Koski')],
          validFrom: '2026-01-01',
        }),
        tenancy({ id: 'b', validFrom: '2026-12-01' }),
      ],
    })
    expect(year(data, 2026, '2026-11-27').details.tenancies).toEqual([
      { name: 'Aino Koski', from: '2026-01-01', to: '2026-11-27' },
    ])
  })

  test('The share at the end of the year', () => {
    const data = input({
      ownership: ownership(
        [5000, '2024-01-01', '2025-06-30'],
        [10000, '2025-07-01', null],
      ),
    })
    expect(year(data).details.share).toBe(10000)
  })

  test("The share at the end of the user's period", () => {
    const data = input({
      ownership: ownership(
        [5000, '2024-01-01', '2025-06-30'],
        [0, '2025-07-01', null],
      ),
    })
    expect(year(data).details.share).toBe(5000)
  })
})

const together = (
  ...spans: [number, number, string, string | null][]
): Period[] =>
  spans.map(([annika, mikko, validFrom, validTo]) => ({
    validFrom,
    validTo,
    reason: null,
    shares: [
      { userId: 'annika', share: annika },
      { userId: 'mikko', share: mikko },
    ].filter((s) => s.share > 0),
  }))

const MIKKO = { kind: 'owner', userId: 'mikko' } as const
const WHOLE = { kind: 'whole' } as const

describe('Checks in the year summary', () => {
  const paid = rentIn2025()
  const owned = { tenancies: [tenancy()] }

  test('A month not paid', () => {
    const result = year(input({ ...owned, payments: paid }))
    expect(result.checks).toContainEqual({
      kind: 'unpaid',
      months: ['2025-12'],
    })
  })

  test('A partly paid month', () => {
    const payments = [
      ...paid.filter((p) => p.month !== '2025-11'),
      payment('2025-11', 50000, '2025-11-05'),
      payment('2025-12', 89000, '2025-12-05'),
    ]
    const result = year(input({ ...owned, payments }))
    expect(result.checks).toContainEqual({
      kind: 'partly_paid',
      months: [{ month: '2025-11', missing: 39000 }],
    })
    expect(result.checks.map((c) => c.kind)).not.toContain('unpaid')
  })

  test('Months before the user owned are not checked', () => {
    const result = year(
      input({
        ...owned,
        ownership: ownership([10000, '2025-12-01', null]),
        payments: [],
      }),
    )
    expect(result.checks).toContainEqual({
      kind: 'unpaid',
      months: ['2025-12'],
    })
  })

  test('Vacant months with charges', () => {
    const data = input({
      tenancies: [tenancy({ validTo: '2025-09-30' })],
      payments: paid.slice(0, 9),
      charges: { exceptions: {}, maintenance: [amount(24458)], financing: [] },
    })
    const result = year(data)
    expect(result.checks).toContainEqual({
      kind: 'vacant',
      months: ['2025-10', '2025-11', '2025-12'],
      rows: [{ row: '2.2', cents: 3 * 24458 }],
    })
    expect(result.rows['2.2'].cents).toBe(12 * 24458)
  })

  const maintenanceOnly = {
    exceptions: {},
    maintenance: [amount(24458)],
    financing: [],
  }
  const financing = (): FlatYearInput['charges']['financing'] => [
    { id: 'f', name: null, periods: [amount(6050)] },
  ]
  const ended = { tenancies: [tenancy({ validTo: '2025-09-30' })] }
  const vacantCheck = (
    data: FlatYearInput,
    holder: Parameters<typeof flatYear>[1] = ANNIKA,
  ) =>
    flatYear(data, holder, 2025, TODAY).checks.find((c) => c.kind === 'vacant')

  test("The vacant months' costs by row", () => {
    const data = input({
      ...ended,
      ownership: always(5000),
      charges: { ...maintenanceOnly, financing: financing() },
      treatments: [treatment('income_recognised', '2024-01-01')],
      usageCharges: [
        {
          id: 'w',
          kind: 'water',
          basis: 'per_occupant',
          description: null,
          exceptions: [],
          periods: [amount(2200)],
        },
        {
          id: 'p',
          kind: 'parking',
          basis: 'fixed',
          description: null,
          exceptions: [],
          periods: [amount(1500)],
        },
      ],
    })
    expect(vacantCheck(data)).toMatchObject({
      months: ['2025-10', '2025-11', '2025-12'],
      rows: [
        { row: '2.2', cents: 39987 },
        { row: '2.3', cents: 9075 },
        { row: '2.5', cents: 2250 },
      ],
    })
  })

  test("A capitalised financing charge is not in the vacant months' costs", () => {
    const data = input({
      ...ended,
      charges: { ...maintenanceOnly, financing: financing() },
      treatments: [treatment('capitalised', '2024-01-01')],
    })
    expect(vacantCheck(data)).toMatchObject({
      months: ['2025-10', '2025-11', '2025-12'],
      rows: [{ row: '2.2', cents: 73374 }],
    })
  })

  test('A share change during the vacant months', () => {
    const data = input({
      ...ended,
      ownership: ownership(
        [5000, '2024-01-01', '2025-10-31'],
        [10000, '2025-11-01', null],
      ),
      charges: maintenanceOnly,
    })
    expect(vacantCheck(data)).toMatchObject({
      months: ['2025-10', '2025-11', '2025-12'],
      rows: [{ row: '2.2', cents: 61145 }],
    })
  })

  test("The whole flat's vacant months' costs", () => {
    const data = input({
      ...ended,
      ownership: together([5000, 5000, '2024-01-01', null]),
      charges: maintenanceOnly,
    })
    expect(vacantCheck(data, WHOLE)).toMatchObject({
      months: ['2025-10', '2025-11', '2025-12'],
      rows: [{ row: '2.2', cents: 73374 }],
    })
  })

  test('A vacant month with only a capitalised financing charge', () => {
    const data = input({
      charges: { exceptions: {}, maintenance: [], financing: financing() },
      treatments: [treatment('capitalised', '2024-01-01')],
    })
    expect(vacantCheck(data)).toBeUndefined()
  })

  test("No vacant months check when every row's costs round to 0 at the share", () => {
    const data = input({
      ...ended,
      ownership: always(1),
      usageCharges: [
        {
          id: 'p',
          kind: 'parking',
          basis: 'fixed',
          description: null,
          exceptions: [],
          periods: [amount(1500)],
        },
      ],
    })
    expect(vacantCheck(data)).toBeUndefined()
  })

  test('A vacant month without charges is not named', () => {
    const data = input({ tenancies: [tenancy({ validTo: '2025-09-30' })] })
    expect(year(data).checks.map((c) => c.kind)).not.toContain('vacant')
  })

  test('A financing charge without a treatment', () => {
    const data = input({
      charges: {
        exceptions: {},
        maintenance: [],
        financing: [
          { id: 'f', name: null, periods: [amount(6050, '2025-01-01')] },
        ],
      },
    })
    const result = year(data)
    const check = result.checks.find((c) => c.kind === 'treatment_not_set')
    expect(check && 'months' in check ? check.months : []).toHaveLength(12)
    expect(result.rows['2.3'].cents).toBe(0)
    expect(result.outside.capitalised).toBe(0)
  })

  test('Two financing charges without a treatment count each month once', () => {
    const data = input({
      charges: {
        exceptions: {},
        maintenance: [],
        financing: [
          { id: 'f1', name: null, periods: [amount(6050, '2025-01-01')] },
          {
            id: 'f2',
            name: 'Putkiremontti',
            periods: [amount(6050, '2025-01-01')],
          },
        ],
      },
    })
    const check = year(data).checks.find((c) => c.kind === 'treatment_not_set')
    expect(check && 'months' in check ? check.months : []).toHaveLength(12)
  })

  test('A share change', () => {
    const data = input({
      ownership: ownership(
        [5000, '2024-01-01', '2025-06-30'],
        [10000, '2025-07-01', null],
      ),
    })
    expect(year(data).checks).toContainEqual({
      kind: 'share_changed',
      on: '2025-07-01',
      from: 5000,
      to: 10000,
    })
  })

  test('A share bought during the year', () => {
    const data = input({ ownership: ownership([5000, '2025-10-01', null]) })
    expect(year(data).checks).toContainEqual({
      kind: 'share_changed',
      on: '2025-10-01',
      from: 0,
      to: 5000,
    })
  })

  test('A share from the start of the year is not a change', () => {
    const data = input({ ownership: ownership([5000, '2025-01-01', null]) })
    expect(year(data).checks.map((c) => c.kind)).not.toContain('share_changed')
  })

  test('An improvement before the first tenancy', () => {
    const data = input({
      tenancies: [tenancy({ validFrom: '2025-06-01' })],
      entries: [improvement(1200000, '2025-04-20', 'ten_year')],
    })
    const result = year(data)
    expect(result.checks).toContainEqual({
      kind: 'improvement_before_letting',
      entries: [{ id: 'entry-2025-04-20', date: '2025-04-20', note: null }],
    })
    expect(result.rows['2.5'].cents).toBe(120000)
  })

  test('An improvement during a tenancy is not checked', () => {
    const data = input({
      tenancies: [tenancy({ validFrom: '2025-06-01' })],
      entries: [improvement(1200000, '2025-08-05', 'ten_year')],
    })
    expect(
      year(data).checks.some((c) => c.kind === 'improvement_before_letting'),
    ).toBe(false)
  })

  test('an improvement in a flat without a tenancy is checked, one added to the acquisition cost is not', () => {
    const data = input({
      entries: [
        improvement(1200000, '2025-08-05', 'ten_year'),
        improvement(50000, '2025-09-05', 'acquisition_cost'),
        improvement(70000, '2024-09-05', 'ten_year'),
      ],
    })
    expect(year(data).checks).toContainEqual({
      kind: 'improvement_before_letting',
      entries: [{ id: 'entry-2025-08-05', date: '2025-08-05', note: null }],
    })
  })

  test('A month with two tenancies is named once', () => {
    const data = input({
      tenancies: [
        tenancy({ id: 'a', validTo: '2025-06-14' }),
        tenancy({
          id: 'b',
          tenants: [tenantNamed('Mikko Laine')],
          validFrom: '2025-06-15',
        }),
      ],
      payments: [
        ...paid.slice(0, 5).map((p) => ({ ...p, tenancyId: 'a' })),
        { ...payment('2025-06', 20000, '2025-06-05'), tenancyId: 'a' },
        { ...payment('2025-06', 20000, '2025-06-16'), tenancyId: 'b' },
        ...paid.slice(6).map((p) => ({ ...p, tenancyId: 'b' })),
        { ...payment('2025-12', 89000, '2025-12-05'), tenancyId: 'b' },
      ],
    })
    const check = year(data).checks.find((c) => c.kind === 'partly_paid')
    expect(check).toEqual({
      kind: 'partly_paid',
      // June 1–14 and 15–30 of 89000 a month, by days: 41533 + 47467.
      months: [{ month: '2025-06', missing: 89000 - 40000 }],
    })
  })
})

/** Annika and Mikko owning together: `[annika, mikko, from, to]` each. */
describe('The whole flats', () => {
  const split = input({
    ownership: together([5000, 5000, '2024-01-01', null]),
    payments: [payment('2025-02', 89000, '2025-02-03')],
  })

  test("The whole flat counts every owner's share", () => {
    expect(flatYear(split, WHOLE, 2025, TODAY).rows['2.1'].cents).toBe(89000)
  })

  test("Another owner's rows at their share", () => {
    expect(flatYear(split, MIKKO, 2025, TODAY).rows['2.1'].cents).toBe(44500)
    expect(flatYear(split, ANNIKA, 2025, TODAY).rows['2.1'].cents).toBe(44500)
  })

  test('An owner change in the middle of the year', () => {
    const changed = input({
      ownership: [
        ...together([5000, 5000, '2024-01-01', '2025-06-30']),
        ...together([10000, 0, '2025-07-01', null]),
      ],
      payments: [
        payment('2025-02', 89000, '2025-02-03'),
        payment('2025-08', 89000, '2025-08-03'),
      ],
    })
    const whole = flatYear(changed, WHOLE, 2025, TODAY)
    expect(whole.rows['2.1'].cents).toBe(178000)
    expect(whole.details.share).toBe(10000)
    expect(whole.checks.some((c) => c.kind === 'share_changed')).toBe(false)
    expect(
      flatYear(changed, ANNIKA, 2025, TODAY).checks.some(
        (c) => c.kind === 'share_changed',
      ),
    ).toBe(true)
  })

  test('A flat without an owner in the year is not included', () => {
    expect(flatYear(split, WHOLE, 2023, TODAY).included).toBe(false)
  })
})

describe('The years of another owner', () => {
  test('The years of another owner', () => {
    const owned = together(
      [10000, 0, '2022-06-12', '2025-02-28'],
      [5000, 5000, '2025-03-01', null],
    )
    const today = '2026-03-15'
    expect(summaryYears(owned, MIKKO, today)).toEqual([2025, 2026])
    expect(summaryYears(owned, WHOLE, today)).toEqual([
      2022, 2023, 2024, 2025, 2026,
    ])
  })
})

describe("Tenants in a former owner's period", () => {
  const own = (data: FlatYearInput, y = 2025) =>
    flatYear(data, ANNIKA, y, TODAY, { ownDaysOnly: true })
  const soldMidYear = ownership(
    [5000, '2024-01-01', '2025-06-30'],
    [0, '2025-07-01', null],
  )
  const aino = tenancy({
    id: 'a',
    tenants: [tenantNamed('Aino Koski')],
    validFrom: '2024-03-15',
    validTo: '2025-08-31',
  })
  const pekka = tenancy({
    id: 'b',
    tenants: [tenantNamed('Pekka Laine')],
    validFrom: '2025-10-01',
  })

  test("Only the former owner's tenants", () => {
    const data = input({ ownership: soldMidYear, tenancies: [aino, pekka] })
    expect(own(data).details).toMatchObject({
      tenant: { kind: 'one', name: 'Aino Koski' },
      period: { from: '2025-01-01', to: '2025-06-30' },
      tenancies: [{ name: 'Aino Koski', from: '2025-01-01', to: '2025-06-30' }],
    })
  })

  test('A tenancy only after the sale', () => {
    const data = input({ ownership: soldMidYear, tenancies: [pekka] })
    expect(own(data).details).toMatchObject({
      tenant: { kind: 'none' },
      period: null,
      tenancies: [],
    })
  })

  test('A former owner who kept access sees the whole year', () => {
    const data = input({ ownership: soldMidYear, tenancies: [aino, pekka] })
    expect(year(data).details).toMatchObject({
      tenant: { kind: 'several' },
      period: { from: '2025-01-01', to: '2025-12-31' },
    })
    expect(year(data).details.tenancies).toEqual([
      { name: 'Aino Koski', from: '2025-01-01', to: '2025-08-31' },
      { name: 'Pekka Laine', from: '2025-10-01', to: '2025-12-31' },
    ])
  })

  test('Several tenants within the own days', () => {
    const data = input({
      ownership: soldMidYear,
      tenancies: [
        tenancy({
          id: 'a',
          tenants: [tenantNamed('Aino Koski')],
          validTo: '2025-03-31',
        }),
        tenancy({
          id: 'b',
          tenants: [tenantNamed('Pekka Laine')],
          validFrom: '2025-04-15',
        }),
      ],
    })
    expect(own(data).details).toMatchObject({
      tenant: { kind: 'several' },
      period: { from: '2025-01-01', to: '2025-06-30' },
      tenancies: [
        { name: 'Aino Koski', from: '2025-01-01', to: '2025-03-31' },
        { name: 'Pekka Laine', from: '2025-04-15', to: '2025-06-30' },
      ],
    })
  })

  test('A share ended and started again in the year', () => {
    const data = input({
      ownership: ownership(
        [5000, '2024-01-01', '2025-03-31'],
        [0, '2025-04-01', '2025-08-31'],
        [5000, '2025-09-01', '2025-11-30'],
        [0, '2025-12-01', null],
      ),
      tenancies: [tenancy({ id: 'a', validFrom: '2024-03-15', validTo: null })],
    })
    const details = own(data).details
    expect(details.tenant).toEqual({ kind: 'one', name: 'Aino Koski' })
    expect(details.period).toEqual({ from: '2025-01-01', to: '2025-11-30' })
    expect(details.tenancies).toEqual([
      { name: 'Aino Koski', from: '2025-01-01', to: '2025-03-31' },
      { name: 'Aino Koski', from: '2025-09-01', to: '2025-11-30' },
    ])
  })

  test('Periods that follow each other are one run', () => {
    const data = input({
      ownership: ownership(
        [5000, '2024-01-01', '2025-03-31'],
        [3000, '2025-04-01', '2025-06-30'],
        [0, '2025-07-01', null],
      ),
      tenancies: [tenancy({ id: 'a', validFrom: '2024-03-15' })],
    })
    expect(own(data).details.tenancies).toEqual([
      { name: 'Aino Koski', from: '2025-01-01', to: '2025-06-30' },
    ])
  })

  test('Rent paid in advance by a tenant after the sale', () => {
    const data = input({
      ownership: soldMidYear,
      tenancies: [aino, pekka],
      payments: [
        { ...payment('2025-04', 89000, '2025-04-04'), tenancyId: 'a' },
        { ...payment('2025-10', 89000, '2025-06-28'), tenancyId: 'b' },
      ],
    })
    const tenants = (options: { ownDaysOnly?: boolean }) =>
      flatItems(data, ANNIKA, 2025, TODAY, options).items.flatMap((item) =>
        item.source.kind === 'payment'
          ? [item.source.tenants && tenantNames(item.source.tenants)]
          : [],
      )
    // The payment counts, but a tenancy after the sale isn't named.
    expect(tenants({ ownDaysOnly: true })).toEqual(['Aino Koski', null])
    expect(tenants({})).toEqual(['Aino Koski', 'Pekka Laine'])
  })
})
