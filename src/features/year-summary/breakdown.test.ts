import { describe, expect, test } from 'vitest'
import type { Period } from '#/features/ownership/periods'
import type { Period as ValuePeriod } from '#/features/recurring-amounts/periods'
import { rowBreakdown } from './breakdown'
import {
  flatItems,
  flatYear,
  ROW_NUMBERS,
  type FlatYearInput,
  type Holder,
  type SummaryEntry,
  type SummaryPayment,
  type SummaryTenancy,
} from './summary'
import { tenantNamed } from '#/test/tenants'

const TODAY = '2027-11-25'
const ANNIKA: Holder = { kind: 'owner', userId: 'annika' }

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

const tenancy: SummaryTenancy = {
  id: 't',
  tenants: [tenantNamed('Aino Virtanen')],
  validFrom: '2025-01-01',
  validTo: null,
  dueDay: 5,
  occupants: [],
  rentExceptions: [],
  rent: [amount(89000, '2025-01-01')],
  fees: [],
}

const input = (over: Partial<FlatYearInput> = {}): FlatYearInput => ({
  propertyId: 'flat',
  housingCompany: { name: 'As Oy', businessId: null, apartmentNumber: null },
  ownership: always(10000),
  tenancies: [tenancy],
  payments: [],
  entries: [],
  charges: { exceptions: {}, maintenance: [], financing: [] },
  treatments: [],
  usageCharges: [],
  ...over,
})

const payment = (
  month: string,
  paidOn: string,
  over: Partial<SummaryPayment> = {},
): SummaryPayment => ({
  tenancyId: 't',
  month,
  amount: 89000,
  paidOn,
  ...over,
})

const entry = (
  id: string,
  category: SummaryEntry['category'],
  cents: number,
  date: string,
  note: string | null = null,
): SummaryEntry => ({
  id,
  category,
  note,
  amount: cents,
  date,
  improvementDeduction: null,
})

/** The breakdown, after checking every part against the row's own amount. */
function breakdownOf(
  data: FlatYearInput,
  year: number,
  holder: Holder = ANNIKA,
) {
  const flat = flatYear(data, holder, year, TODAY)
  const { items } = flatItems(data, holder, year, TODAY)
  const result = rowBreakdown(items, flat)
  for (const row of ROW_NUMBERS) {
    for (const part of result[row]) {
      const counted = flat.rows[row].parts.find((p) => p.key === part.part)
      if (counted === undefined) {
        // Only damage kept with no annual repairs is in no row.
        expect(part.part).toBe('deposit_damage')
        expect(part.cents).toBe(0)
        expect(part.damage?.counted).toBe(0)
      } else {
        expect(part.cents).toBe(counted.cents)
      }
    }
    for (const counted of flat.rows[row].parts) {
      expect(result[row].some((p) => p.part === counted.key)).toBe(true)
    }
  }
  return result
}

describe('The breakdown of a form 7H row', () => {
  test('A rent payment in row 2.1', () => {
    const result = breakdownOf(
      input({ payments: [payment('2026-01', '2026-02-03')] }),
      2026,
    )
    expect(result['2.1']).toEqual([
      {
        part: 'rent_payments',
        shared: false,
        cents: 89000,
        groups: [
          {
            share: 10000,
            cents: 89000,
            lines: [
              {
                kind: 'payment',
                date: '2026-02-03',
                month: '2026-01',
                tenancyId: 't',
                tenants: [tenantNamed('Aino Virtanen')],
                fromDeposit: false,
                cents: 89000,
              },
            ],
          },
        ],
      },
    ])
  })

  test('The tenths of an improvement in row 2.5', () => {
    const result = breakdownOf(
      input({
        ownership: ownership([5000, '2020-01-01', null]),
        entries: [
          {
            ...entry(
              'kitchen',
              'improvement',
              1200000,
              '2024-09-15',
              'Keittiöremontti',
            ),
            improvementDeduction: 'ten_year',
          },
        ],
      }),
      2026,
    )
    expect(result['2.5']).toEqual([
      {
        part: 'improvement_tenths',
        shared: true,
        cents: 60000,
        groups: [
          {
            share: 5000,
            cents: 1200000,
            tenth: 120000,
            lines: [
              {
                kind: 'entry',
                date: '2024-09-15',
                id: 'kitchen',
                category: 'improvement',
                note: 'Keittiöremontti',
                cents: 1200000,
                tenth: 3,
              },
            ],
          },
        ],
      },
    ])
  })

  test('the tenths are grouped by counted share, never in a year it is 0', () => {
    const tenYear = (id: string, date: string) => ({
      ...entry(id, 'improvement', 100000, date),
      improvementDeduction: 'ten_year' as const,
    })
    const data = input({
      ownership: ownership(
        [10000, '2020-01-01', '2024-12-31'],
        [5000, '2025-01-01', null],
      ),
      entries: [tenYear('a', '2023-05-01'), tenYear('b', '2025-05-01')],
    })
    const [part] = breakdownOf(data, 2025)['2.5']
    // a's share fell to 5000 at the end of 2025; b was paid at 5000.
    expect(part.groups.map((g) => [g.share, g.cents, g.tenth])).toEqual([
      [5000, 200000, 20000],
    ])
    expect(part.cents).toBe(10000)
    const sold = input({
      ownership: ownership([10000, '2020-01-01', '2024-12-31']),
      entries: [tenYear('a', '2023-05-01')],
    })
    expect(breakdownOf(sold, 2025)['2.5']).toEqual([])
  })

  test('Entries with their notes', () => {
    const result = breakdownOf(
      input({
        ownership: always(5000),
        entries: [
          entry(
            'repair',
            'annual_repair',
            134200,
            '2025-04-10',
            'Kylpyhuoneen silikonit',
          ),
          entry('insurance', 'insurance', 18600, '2025-02-01'),
        ],
      }),
      2025,
    )
    expect(result['2.4']).toEqual([
      {
        part: 'annual_repair',
        shared: true,
        cents: 67100,
        groups: [
          {
            share: 5000,
            cents: 134200,
            lines: [
              {
                kind: 'entry',
                date: '2025-04-10',
                id: 'repair',
                category: 'annual_repair',
                note: 'Kylpyhuoneen silikonit',
                cents: 134200,
              },
            ],
          },
        ],
      },
    ])
    expect(result['2.5'][0]?.groups[0]?.lines).toEqual([
      {
        kind: 'entry',
        date: '2025-02-01',
        id: 'insurance',
        category: 'insurance',
        note: null,
        cents: 18600,
      },
    ])
  })

  test('Charges as runs of months', () => {
    const result = breakdownOf(
      input({
        charges: {
          exceptions: {},
          maintenance: [
            amount(19617, '2024-01-01', '2025-06-30'),
            amount(20000, '2025-07-01'),
          ],
          financing: [],
        },
      }),
      2025,
    )
    expect(result['2.2'][0]?.groups[0]?.lines).toEqual([
      {
        kind: 'run',
        name: null,
        from: '2025-01',
        to: '2025-06',
        monthly: 19617,
        cents: 117702,
      },
      {
        kind: 'run',
        name: null,
        from: '2025-07',
        to: '2025-12',
        monthly: 20000,
        cents: 120000,
      },
    ])
  })

  test("A one-off month in the charges' runs", () => {
    const result = breakdownOf(
      input({
        charges: {
          exceptions: {
            maintenance: [
              {
                id: 'e',
                month: '2025-03',
                amount: 0,
                note: 'Vastikevapaa kuukausi',
              },
            ],
          },
          maintenance: [amount(20000, '2024-01-01')],
          financing: [],
        },
      }),
      2025,
    )
    const part = result['2.2'][0]
    expect(part.cents).toBe(220000)
    expect(part.groups[0]?.lines).toEqual([
      {
        kind: 'run',
        name: null,
        from: '2025-01',
        to: '2025-02',
        monthly: 20000,
        cents: 40000,
      },
      {
        kind: 'run',
        name: null,
        from: '2025-03',
        to: '2025-03',
        monthly: 0,
        cents: 0,
        oneOff: { note: 'Vastikevapaa kuukausi' },
      },
      {
        kind: 'run',
        name: null,
        from: '2025-04',
        to: '2025-12',
        monthly: 20000,
        cents: 180000,
      },
    ])
  })

  test('a one-off month with the same amount as its neighbours is still a run of its own', () => {
    const result = breakdownOf(
      input({
        charges: {
          exceptions: {
            maintenance: [
              { id: 'e', month: '2025-03', amount: 20000, note: null },
            ],
          },
          maintenance: [amount(20000, '2024-01-01')],
          financing: [],
        },
      }),
      2025,
    )
    const runs = result['2.2'][0].groups[0]?.lines
    expect(runs).toHaveLength(3)
    expect(runs[1]).toMatchObject({ from: '2025-03', oneOff: { note: null } })
  })

  test('A share change during the year', () => {
    const payments = Array.from({ length: 12 }, (_, i) => {
      const month = `2025-${String(i + 1).padStart(2, '0')}`
      return payment(month, `${month}-03`)
    })
    const result = breakdownOf(
      input({
        ownership: ownership(
          [5000, '2024-01-01', '2025-06-30'],
          [3333, '2025-07-01', null],
        ),
        payments,
      }),
      2025,
    )
    const [rent] = result['2.1']
    expect(rent.groups.map((g) => [g.share, g.cents, g.lines.length])).toEqual([
      [5000, 534000, 6],
      [3333, 534000, 6],
    ])
    expect(rent.cents).toBe(444982)
  })

  test("The part's amount is not rounded item by item", () => {
    const payments = Array.from({ length: 12 }, (_, i) => {
      const month = `2025-${String(i + 1).padStart(2, '0')}`
      return payment(month, `${month}-03`)
    })
    const result = breakdownOf(
      input({ ownership: always(3333), payments }),
      2025,
    )
    const [rent] = result['2.1']
    expect(rent.groups).toHaveLength(1)
    expect(rent.groups[0]?.cents).toBe(1068000)
    expect(rent.cents).toBe(355964)
  })

  test('Items without a share are left out', () => {
    const result = breakdownOf(
      input({
        ownership: ownership(
          [0, '2024-01-01', '2025-06-30'],
          [5000, '2025-07-01', null],
        ),
        entries: [
          entry('early', 'other_expense', 5000, '2025-03-10'),
          entry('late', 'other_expense', 7000, '2025-08-10'),
        ],
      }),
      2025,
    )
    const lines = result['2.5'][0]?.groups.flatMap((g) => g.lines)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({ kind: 'entry', id: 'late' })
  })

  test('Damage kept over the annual repairs', () => {
    const result = breakdownOf(
      input({
        entries: [entry('repair', 'annual_repair', 15000, '2027-02-01')],
        depositReturns: [
          { tenancyId: 't', returnedOn: '2027-03-01', damageKept: 20000 },
        ],
      }),
      2027,
    )
    const damage = result['2.4'].find((p) => p.part === 'deposit_damage')
    expect(damage).toEqual({
      part: 'deposit_damage',
      shared: false,
      cents: -15000,
      damage: { compensation: 20000, counted: 15000, outside: 5000 },
      groups: [
        {
          share: 10000,
          cents: 20000,
          lines: [
            {
              kind: 'deposit_damage',
              date: '2027-03-01',
              tenancyId: 't',
              tenants: [tenantNamed('Aino Virtanen')],
              cents: 20000,
            },
          ],
        },
      ],
    })
  })

  test('Damage kept with no annual repairs', () => {
    const data = input({
      ownership: always(5000),
      depositReturns: [
        { tenancyId: 't', returnedOn: '2027-03-01', damageKept: 20000 },
      ],
    })
    const result = breakdownOf(data, 2027)
    expect(flatYear(data, ANNIKA, 2027, TODAY).rows['2.4'].cents).toBe(0)
    expect(result['2.4']).toMatchObject([
      {
        part: 'deposit_damage',
        cents: 0,
        damage: { compensation: 10000, counted: 0, outside: 10000 },
        groups: [{ share: 5000, cents: 20000 }],
      },
    ])
  })

  test('Damage kept over the annual repairs at a share', () => {
    const result = breakdownOf(
      input({
        ownership: always(5000),
        entries: [entry('repair', 'annual_repair', 15000, '2027-02-01')],
        depositReturns: [
          { tenancyId: 't', returnedOn: '2027-03-01', damageKept: 20000 },
        ],
      }),
      2027,
    )
    expect(
      result['2.4'].find((p) => p.part === 'deposit_damage'),
    ).toMatchObject({
      cents: -7500,
      damage: { compensation: 10000, counted: 7500, outside: 2500 },
    })
  })

  test('Rent kept from a deposit', () => {
    const result = breakdownOf(
      input({
        payments: [payment('2027-01', '2027-03-01', { fromDeposit: true })],
      }),
      2027,
    )
    expect(result['2.1'][0]?.groups[0]?.lines[0]).toMatchObject({
      kind: 'payment',
      fromDeposit: true,
    })
  })

  test("The whole flat's breakdown", () => {
    const data = input({
      ownership: [
        {
          validFrom: '2024-01-01',
          validTo: null,
          reason: null,
          shares: [
            { userId: 'annika', share: 5000 },
            { userId: 'jussi', share: 5000 },
          ],
        },
      ],
      entries: [
        entry('a', 'annual_repair', 10000, '2025-03-01'),
        entry('b', 'annual_repair', 25000, '2025-05-01'),
      ],
    })
    const result = breakdownOf(data, 2025, { kind: 'whole' })
    const [repairs] = result['2.4']
    expect(repairs.shared).toBe(false)
    expect(repairs.groups).toHaveLength(1)
    expect(repairs.groups[0]?.share).toBe(10000)
    expect(repairs.groups[0]?.cents).toBe(35000)
    expect(repairs.cents).toBe(35000)
  })

  test('two usage charges of one kind stay apart', () => {
    const parking = (id: string, cents: number) => ({
      id,
      kind: 'parking' as const,
      basis: 'fixed' as const,
      description: null,
      exceptions: [],
      periods: [amount(cents, '2025-01-01')],
    })
    const result = breakdownOf(
      input({ usageCharges: [parking('a', 3000), parking('b', 4000)] }),
      2025,
    )
    const part = result['2.5'].find((p) => p.part === 'parking')
    expect(part?.groups[0].lines).toEqual([
      {
        kind: 'run',
        name: null,
        from: '2025-01',
        to: '2025-12',
        monthly: 3000,
        cents: 36000,
      },
      {
        kind: 'run',
        name: null,
        from: '2025-01',
        to: '2025-12',
        monthly: 4000,
        cents: 48000,
      },
    ])
  })

  test('A one-off usage charge in the runs', () => {
    const result = breakdownOf(
      input({
        usageCharges: [
          {
            id: 'p',
            kind: 'parking',
            basis: 'fixed',
            description: null,
            periods: [amount(1500, '2024-01-01')],
            exceptions: [
              {
                id: 'e',
                month: '2025-06',
                amount: 3000,
                note: 'Kaksi paikkaa',
              },
            ],
          },
        ],
      }),
      2025,
    )
    const part = result['2.5'].find((p) => p.part === 'parking')
    expect(part?.cents).toBe(19500)
    expect(part?.groups[0].lines).toEqual([
      {
        kind: 'run',
        name: null,
        from: '2025-01',
        to: '2025-05',
        monthly: 1500,
        cents: 7500,
      },
      {
        kind: 'run',
        name: null,
        from: '2025-06',
        to: '2025-06',
        monthly: 3000,
        cents: 3000,
        oneOff: { note: 'Kaksi paikkaa' },
      },
      {
        kind: 'run',
        name: null,
        from: '2025-07',
        to: '2025-12',
        monthly: 1500,
        cents: 9000,
      },
    ])
  })
})
