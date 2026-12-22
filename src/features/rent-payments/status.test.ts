import { describe, expect, test } from 'vitest'
import type { Period } from '#/features/recurring-amounts/periods'
import type { FeeOfTenancy } from '#/features/tenancies/fees'
import type { TenancyPeriods } from '#/features/tenancies/month'
import {
  defaultPaidOn,
  expectedRent,
  monthStatus,
  monthsNotFullyPaid,
  monthsToMark,
  rentDueDate,
  rentMonths,
  rentThisMonth,
  tenancyMonths,
  type FlatRentData,
  type PaymentOfMonth,
  type RentTenancy,
} from './status'

const rent = (
  ...periods: [string, string | null, number][]
): Period<number>[] =>
  periods.map(([validFrom, validTo, value]) => ({ validFrom, validTo, value }))

/** The month's expected rent of a tenancy with a rent only. */
const expectedTotal = (
  rents: Period<number>[],
  tenancy: RentTenancy,
  month: string,
): number | undefined =>
  expectedRent(
    { rentExceptions: [], rent: rents, occupants: [], fees: [] },
    tenancy,
    month,
  )?.total

const aino: RentTenancy = {
  id: 'aino',
  validFrom: '2025-03-01',
  validTo: null,
  dueDay: 5,
}

/** The tenancy with these periods, the others empty. */
const priced = <T extends RentTenancy>(
  tenancy: T,
  periods: Partial<TenancyPeriods> = {},
): T & TenancyPeriods => ({
  ...tenancy,
  rent: [],
  rentExceptions: [],
  occupants: [],
  fees: [],
  ...periods,
})

const pay = (
  month: string,
  amount: number,
  paidOn: string,
  tenancyId = 'aino',
): PaymentOfMonth => ({ tenancyId, month, amount, paidOn })

describe('Expected rent of a month', () => {
  const flat = rent(['2025-03-01', null, 89000])

  test('A full month', () => {
    expect(expectedTotal(flat, aino, '2026-11')).toBe(89000)
  })

  test('A tenancy starting mid-month', () => {
    expect(
      expectedTotal(flat, { ...aino, validFrom: '2026-11-15' }, '2026-11'),
    ).toBe(47467)
  })

  test('A tenancy ending mid-month', () => {
    expect(
      expectedTotal(flat, { ...aino, validTo: '2027-01-14' }, '2027-01'),
    ).toBe(40194)
  })

  test('A rent change during the tenancy', () => {
    const changed = rent(
      ['2025-03-01', '2026-02-28', 89000],
      ['2026-03-01', null, 92000],
    )
    expect(expectedTotal(changed, aino, '2026-02')).toBe(89000)
    expect(expectedTotal(changed, aino, '2026-03')).toBe(92000)
  })

  test('A tenant change with a new rent mid-month', () => {
    const outgoing = { ...aino, validTo: '2026-11-14' }
    const incoming = { ...aino, id: 'next', validFrom: '2026-11-15' }
    expect(
      expectedTotal(rent(['2025-03-01', null, 80000]), outgoing, '2026-11'),
    ).toBe(37333)
    expect(
      expectedTotal(rent(['2026-11-15', null, 90000]), incoming, '2026-11'),
    ).toBe(48000)
  })

  test('No rent set', () => {
    expect(expectedTotal([], aino, '2026-11')).toBeUndefined()
    expect(
      monthStatus({
        expected: undefined,
        payments: [pay('2026-11', 89000, '2026-11-03')],
        dueDate: '2026-11-05',
        today: '2026-11-22',
      }),
    ).toEqual({ kind: 'rent_not_set' })
  })

  test('rounds halves up', () => {
    // 1 cent × 15 / 30 = 0,5 → 1
    expect(
      expectedTotal(
        rent(['2026-11-01', null, 1]),
        { ...aino, validFrom: '2026-11-16' },
        '2026-11',
      ),
    ).toBe(1)
  })

  test('a tenancy starting and ending in the same month', () => {
    expect(
      expectedTotal(
        flat,
        { ...aino, validFrom: '2026-11-10', validTo: '2026-11-19' },
        '2026-11',
      ),
    ).toBe(29667)
  })

  describe('with one-off rents', () => {
    const exceptions = (
      month: string,
      amount: number,
      note: string | null,
    ) => ({
      aino: [{ id: 'e', month, amount, note }],
    })

    test('A one-off rent in a full month', () => {
      const periods = {
        rent: rent(['2025-03-01', null, 89000]),
        rentExceptions: exceptions('2026-12', 60000, 'Remontti').aino,
        occupants: [],
        fees: [
          {
            id: 'parking',
            kind: 'parking' as const,
            basis: 'fixed' as const,
            description: null,
            amounts: rent(['2025-03-01', null, 1500]),
          },
        ],
      }
      const expected = expectedRent(periods, aino, '2026-12')
      expect(expected?.total).toBe(61500)
      expect(expected?.parts[0]).toEqual({
        type: 'rent',
        amount: 60000,
        perMonth: 60000,
        oneOff: { usual: 89000, note: 'Remontti' },
        days: null,
      })
      expect(expected?.parts[1]).toMatchObject({
        type: 'fee',
        amount: 1500,
      })
    })

    test('A one-off rent in a partial month is not prorated', () => {
      const periods = {
        rent: rent(['2026-11-15', null, 89000]),
        rentExceptions: exceptions('2026-11', 40000, null).aino,
        occupants: rent(['2026-11-15', null, 1]),
        fees: [
          {
            id: 'water',
            kind: 'water' as const,
            basis: 'per_occupant' as const,
            description: null,
            amounts: rent(['2026-11-15', null, 2200]),
          },
        ],
      }
      const expected = expectedRent(
        periods,
        { ...aino, validFrom: '2026-11-15' },
        '2026-11',
      )
      // The rent 40000 in full, water 2200 × 16 ÷ 30 = 1173.
      expect(expected?.total).toBe(41173)
      expect(expected?.parts.map((p) => p.amount)).toEqual([40000, 1173])
    })

    test('A rent-free month', () => {
      const data = {
        tenancies: [
          priced(aino, {
            rent: rent(['2025-03-01', null, 89000]),
            rentExceptions: exceptions('2026-12', 0, null).aino,
          }),
        ],
        payments: [],
        today: '2026-12-20',
      }
      const [row] = rentMonths({ ...data, from: '2026-12', to: '2026-12' })
      expect(row.expected).toBe(0)
      expect(row.status).toEqual({ kind: 'nothing_to_pay' })
      expect(
        monthsNotFullyPaid(data).filter((r) => r.month === '2026-12'),
      ).toEqual([])
    })
  })
})

describe('The parts of a month carry their price and their days', () => {
  const water = {
    id: 'water',
    kind: 'water' as const,
    basis: 'per_occupant' as const,
    description: null,
    amounts: rent(['2025-03-01', null, 2200]),
  }
  const periods = {
    rent: rent(['2025-03-01', null, 89000]),
    rentExceptions: [],
    occupants: rent(['2025-03-01', null, 2]),
    fees: [water],
  }

  test('A prorated month has the days of the month', () => {
    const expected = expectedRent(
      periods,
      { ...aino, validFrom: '2026-11-15' },
      '2026-11',
    )
    // 16 of 30 days.
    expect(expected?.parts[0]).toMatchObject({
      type: 'rent',
      perMonth: 89000,
      amount: 47467,
      days: { runs: 16, of: 30 },
    })
    expect(expected?.parts[1]).toMatchObject({
      type: 'fee',
      perUnit: 2200,
      persons: 2,
      amount: 2347,
      days: { runs: 16, of: 30 },
    })
  })

  test('A full month has no days', () => {
    const expected = expectedRent(periods, aino, '2026-11')
    expect(expected?.parts[0]).toMatchObject({
      perMonth: 89000,
      amount: 89000,
      days: null,
    })
    expect(expected?.parts[1]).toMatchObject({ amount: 4400, days: null })
  })

  test('A one-off rent has its amount and no days', () => {
    const expected = expectedRent(
      {
        ...periods,
        rentExceptions: [
          { id: 'e', month: '2026-11', amount: 60000, note: null },
        ],
      },
      { ...aino, validFrom: '2026-11-15' },
      '2026-11',
    )
    expect(expected?.parts[0]).toMatchObject({
      type: 'rent',
      perMonth: 60000,
      amount: 60000,
      days: null,
    })
    // The fee is still in proportion.
    expect(expected?.parts[1]).toMatchObject({ days: { runs: 16, of: 30 } })
  })
})

describe('with the tenant fees', () => {
  describe('Expected rent of a month', () => {
    const water: FeeOfTenancy = {
      id: 'water',
      kind: 'water',
      basis: 'per_occupant',
      description: null,
      amounts: rent(['2025-03-01', null, 2200]),
    }
    const parking: FeeOfTenancy = {
      id: 'parking',
      kind: 'parking',
      basis: 'fixed',
      description: null,
      amounts: rent(['2025-03-01', null, 1500]),
    }
    const amounts = (
      fees: FeeOfTenancy[],
      occupants = rent(['2025-03-01', null, 2]),
      rents = rent(['2025-03-01', null, 89000]),
    ) => ({ rent: rents, rentExceptions: [], occupants, fees })

    test('The rent with the tenant fees', () => {
      const expected = expectedRent(amounts([water, parking]), aino, '2026-11')
      expect(expected?.total).toBe(94900)
      expect(expected?.parts).toEqual([
        { type: 'rent', amount: 89000, perMonth: 89000, days: null },
        {
          type: 'fee',
          feeId: 'water',
          kind: 'water',
          description: null,
          persons: 2,
          perUnit: 2200,
          amount: 4400,
          days: null,
        },
        {
          type: 'fee',
          feeId: 'parking',
          kind: 'parking',
          description: null,
          persons: null,
          perUnit: 1500,
          amount: 1500,
          days: null,
        },
      ])
    })

    test('Fees by days in a partial month', () => {
      const started = expectedRent(
        amounts(
          [{ ...water, amounts: rent(['2026-11-15', null, 2200]) }],
          rent(['2026-11-15', null, 1]),
          rent(['2026-11-15', null, 89000]),
        ),
        { ...aino, validFrom: '2026-11-15' },
        '2026-11',
      )
      expect(started?.total).toBe(48640)
      expect(started?.parts.map((part) => part.amount)).toEqual([47467, 1173])
    })

    test('Fees without a rent', () => {
      expect(
        expectedRent(amounts([parking], [], []), aino, '2026-11'),
      ).toBeNull()
      const [row] = rentMonths({
        tenancies: [priced(aino, { fees: [parking] })],
        payments: [],
        from: '2026-11',
        to: '2026-11',
        today: '2026-11-22',
      })
      expect(row.status).toEqual({ kind: 'rent_not_set' })
    })

    test('an ended fee and a fee not yet started add nothing', () => {
      const ended = {
        ...parking,
        amounts: rent(
          ['2025-03-01', '2026-10-31', 1500],
          ['2026-11-01', null, 0],
        ),
      }
      const later = { ...parking, amounts: rent(['2027-01-01', null, 1500]) }
      expect(
        expectedRent(amounts([ended, later]), aino, '2026-11')?.parts,
      ).toEqual([{ type: 'rent', amount: 89000, perMonth: 89000, days: null }])
    })

    test('the status reads the total', () => {
      const [row] = rentMonths({
        tenancies: [
          priced(aino, {
            rent: rent(['2025-03-01', null, 89000]),
            occupants: rent(['2025-03-01', null, 2]),
            fees: [water, parking],
          }),
        ],
        payments: [pay('2026-11', 89000, '2026-11-03')],
        from: '2026-11',
        to: '2026-11',
        today: '2026-11-22',
      })
      expect(row.expected).toBe(94900)
      expect(row.status).toEqual({ kind: 'partly_paid', missing: 5900 })
    })
  })
})

describe('The rent status of a month', () => {
  const status = (
    payments: PaymentOfMonth[],
    today: string,
    expected = 89000,
    due = '2026-11-05',
  ) => monthStatus({ expected, payments, dueDate: due, today })

  test('Due until the due date', () => {
    expect(status([], '2026-11-05')).toEqual({ kind: 'due', on: '2026-11-05' })
  })

  test('Late from the day after the due date', () => {
    expect(status([], '2026-11-22')).toEqual({ kind: 'late', days: 17 })
  })

  test('Partly paid', () => {
    expect(status([pay('2026-11', 50000, '2026-11-04')], '2026-11-22')).toEqual(
      { kind: 'partly_paid', missing: 39000 },
    )
  })

  test('Paid in two payments', () => {
    expect(
      status(
        [
          pay('2026-11', 50000, '2026-11-04'),
          pay('2026-11', 39000, '2026-11-20'),
        ],
        '2026-11-22',
      ),
    ).toEqual({ kind: 'paid', on: '2026-11-20' })
  })

  test('Paid more than expected', () => {
    expect(
      status([pay('2026-11', 90000, '2026-11-03')], '2026-11-22').kind,
    ).toBe('paid')
  })

  test('A rent of 0 € is never late', () => {
    expect(status([], '2026-11-22', 0)).toEqual({ kind: 'nothing_to_pay' })
    expect(
      monthsNotFullyPaid({
        tenancies: [priced(aino, { rent: rent(['2025-03-01', null, 0]) })],
        payments: [],
        today: '2026-11-22',
      }),
    ).toEqual([])
  })

  test('a payment in a month without rent shows it as paid', () => {
    expect(
      status([pay('2026-11', 100, '2026-11-03')], '2026-11-22', 0),
    ).toEqual({ kind: 'paid', on: '2026-11-03' })
  })

  test('The due date in the first month is no earlier than the start', () => {
    const starting = { ...aino, validFrom: '2026-11-15' }
    const due = rentDueDate(starting, '2026-11')
    expect(due).toBe('2026-11-15')
    expect(status([], '2026-11-10', 47467, due).kind).toBe('due')
    expect(status([], '2026-11-16', 47467, due)).toEqual({
      kind: 'late',
      days: 1,
    })
  })

  test('The due day in a shorter month', () => {
    expect(rentDueDate({ ...aino, dueDay: 31 }, '2027-02')).toBe('2027-02-28')
  })
})

describe('Months not fully paid', () => {
  const flat = rent(['2023-01-01', null, 89000])

  test('Earlier months of this and last year count', () => {
    const months = monthsNotFullyPaid({
      tenancies: [priced(aino, { rent: flat })],
      payments: rentPaidThrough('2025-11'),
      today: '2026-01-20',
    })
    expect(months.map((row) => row.month)).toEqual(['2026-01', '2025-12'])
  })

  test("Months two years back don't count", () => {
    const old: RentTenancy = {
      id: 'pekka',
      validFrom: '2023-01-01',
      validTo: '2024-12-31',
      dueDay: 5,
    }
    expect(
      monthsNotFullyPaid({
        tenancies: [priced(old, { rent: flat })],
        payments: [],
        today: '2026-11-22',
      }),
    ).toEqual([])
  })

  test("A month before its due date doesn't count", () => {
    const months = monthsNotFullyPaid({
      tenancies: [priced(aino, { rent: flat })],
      payments: rentPaidThrough('2026-10'),
      today: '2026-11-03',
    })
    expect(months).toEqual([])
  })

  test('a partly paid month counts, a month without a rent does not', () => {
    const months = monthsNotFullyPaid({
      tenancies: [
        priced(aino, { rent: rent(['2025-03-01', '2026-09-30', 89000]) }),
      ],
      payments: [
        ...rentPaidThrough('2026-08'),
        pay('2026-09', 50000, '2026-09-04'),
      ],
      today: '2026-11-22',
    })
    expect(months.map((row) => [row.month, row.status.kind])).toEqual([
      ['2026-09', 'partly_paid'],
    ])
  })
})

describe('Months of a tenancy', () => {
  test('lists the months a tenancy runs in, clipped to the range', () => {
    expect(
      tenancyMonths(
        { ...aino, validFrom: '2025-11-15', validTo: '2026-02-14' },
        '2025-01',
        '2026-12',
      ),
    ).toEqual(['2025-11', '2025-12', '2026-01', '2026-02'])
    expect(tenancyMonths(aino, '2026-10', '2026-11')).toEqual([
      '2026-10',
      '2026-11',
    ])
  })

  test('two tenancies in one month give two rows, newest month first', () => {
    const pekka: RentTenancy = {
      id: 'pekka',
      validFrom: '2024-06-01',
      validTo: '2025-02-14',
      dueDay: 1,
    }
    const ainoFromMid = { ...aino, validFrom: '2025-02-15' }
    const rows = rentMonths({
      tenancies: [
        priced(pekka, { rent: rent(['2024-06-01', null, 89000]) }),
        priced(ainoFromMid, { rent: rent(['2025-02-15', null, 89000]) }),
      ],
      payments: [],
      from: '2025-01',
      to: '2025-03',
      today: '2025-03-20',
    })
    expect(rows.map((row) => [row.month, row.tenancy.id])).toEqual([
      ['2025-03', 'aino'],
      ['2025-02', 'aino'],
      ['2025-02', 'pekka'],
      ['2025-01', 'pekka'],
    ])
    expect(rows[1]?.expected).toBe(44500)
    expect(rows[1]?.missing).toBe(44500)
  })
})

/** Every month of `aino` from her start through `last`, paid on the 3rd. */
function rentPaidThrough(last: string): PaymentOfMonth[] {
  return tenancyMonths(aino, '2025-03', last).map((month) =>
    pay(month, 89000, `${month}-03`),
  )
}

describe('The rent summary on the flats list', () => {
  const tenancy = (
    id: string,
    validFrom: string,
    validTo: string | null = null,
  ) => ({
    id,
    validFrom,
    validTo,
    dueDay: 5,
    contractType: 'open_ended' as const,
    termEnd: null,
    noticeGivenBy: null,
    noticeDate: null,
  })
  type T = ReturnType<typeof tenancy>
  const flat = (
    propertyId: string,
    tenancies: T[],
    rentPeriods: Period<number>[],
    payments: PaymentOfMonth[] = [],
  ): FlatRentData<T & TenancyPeriods> => ({
    propertyId,
    // Each tenancy with the same rent periods.
    tenancies: tenancies.map((t) => priced(t, { rent: rentPeriods })),
    payments,
  })

  test("The summary adds up this month's rent of every flat", () => {
    const summary = rentThisMonth(
      [
        flat(
          'kuusikuja',
          [tenancy('aino', '2025-03-01')],
          rent(['2025-03-01', null, 89000]),
        ),
        flat(
          'koivupolku',
          [tenancy('ville', '2026-01-01')],
          rent(['2026-01-01', null, 64000]),
          [pay('2026-11', 64000, '2026-11-03', 'ville')],
        ),
        flat('rantatie', [], []),
      ],
      '2026-11-22',
    )
    expect(summary).toMatchObject({
      received: 64000,
      expected: 153000,
      late: 1,
      hasRent: true,
    })
    expect(summary.rows.kuusikuja?.status).toEqual({ kind: 'late', days: 17 })
    expect(summary.rows.koivupolku?.status.kind).toBe('paid')
    expect(summary.rows.rantatie).toBeUndefined()
  })

  test('A shared flat counts with its whole rent', () => {
    const summary = rentThisMonth(
      [
        flat(
          'kuusikuja',
          [tenancy('aino', '2025-03-01')],
          rent(['2025-03-01', null, 89000]),
        ),
      ],
      '2026-11-22',
    )
    expect(summary).toMatchObject({ received: 0, expected: 89000 })
  })

  test('A tenancy that starts mid-month counts by days', () => {
    const summary = rentThisMonth(
      [
        flat(
          'kuusikuja',
          [tenancy('aino', '2026-11-15')],
          rent(['2026-11-01', null, 90000]),
        ),
      ],
      '2026-11-22',
    )
    expect(summary).toMatchObject({ received: 0, expected: 48000 })
  })

  test('Both tenancies of a mid-month change count', () => {
    const summary = rentThisMonth(
      [
        flat(
          'kuusikuja',
          [
            tenancy('pekka', '2024-01-01', '2026-11-14'),
            tenancy('aino', '2026-11-15'),
          ],
          rent(['2024-01-01', null, 90000]),
          [pay('2026-11', 42000, '2026-11-02', 'pekka')],
        ),
      ],
      '2026-11-22',
    )
    expect(summary).toMatchObject({ received: 42000, expected: 90000 })
    // The card shows the current tenancy's month, due on its first day.
    expect(summary.rows.kuusikuja?.tenancy.id).toBe('aino')
    expect(summary.rows.kuusikuja?.status).toEqual({ kind: 'late', days: 7 })
    expect(summary.late).toBe(1)
  })

  test('A payment for a month without rent is left out', () => {
    const summary = rentThisMonth(
      [
        flat(
          'kuusikuja',
          [tenancy('aino', '2025-03-01')],
          rent(['2025-03-01', null, 89000]),
          [pay('2026-11', 89000, '2026-11-03')],
        ),
        flat(
          'koivupolku',
          [tenancy('ville', '2026-01-01')],
          [],
          [pay('2026-11', 50000, '2026-11-03', 'ville')],
        ),
      ],
      '2026-11-22',
    )
    expect(summary).toMatchObject({ received: 89000, expected: 89000 })
    expect(summary.rows.koivupolku?.status.kind).toBe('rent_not_set')
  })

  test('No summary without rent this month', () => {
    expect(rentThisMonth([flat('rantatie', [], [])], '2026-11-22')).toEqual({
      rows: {},
      expected: 0,
      received: 0,
      late: 0,
      hasRent: false,
    })
  })

  test('a tenancy that starts after this month has no card row', () => {
    const summary = rentThisMonth(
      [
        flat(
          'rantatie',
          [tenancy('aino', '2026-12-01')],
          rent(['2026-12-01', null, 90000]),
        ),
      ],
      '2026-11-22',
    )
    expect(summary.rows.rantatie).toBeUndefined()
    expect(summary.hasRent).toBe(false)
  })

  test("a payment for another month doesn't count", () => {
    const summary = rentThisMonth(
      [
        flat(
          'kuusikuja',
          [tenancy('aino', '2025-03-01')],
          rent(['2025-03-01', null, 89000]),
          [pay('2026-10', 89000, '2026-11-03')],
        ),
      ],
      '2026-11-22',
    )
    expect(summary.received).toBe(0)
  })
})

describe('Recording a rent payment', () => {
  test('A past month defaults to its due date', () => {
    expect(defaultPaidOn('2025-03-05', '2026-12-22')).toBe('2025-03-05')
  })

  test('Before the due date the date defaults to today', () => {
    expect(defaultPaidOn('2026-11-05', '2026-11-03')).toBe('2026-11-03')
  })

  test('Rent paid in advance defaults to today', () => {
    expect(defaultPaidOn('2027-01-05', '2026-12-22')).toBe('2026-12-22')
  })

  test("The first month defaults to the tenancy's start", () => {
    const tenancy = { ...aino, dueDay: 5, validFrom: '2026-11-15' }
    expect(defaultPaidOn(rentDueDate(tenancy, '2026-11'), '2026-11-22')).toBe(
      '2026-11-15',
    )
  })

  test('The due date itself is the default on that day', () => {
    expect(defaultPaidOn('2026-11-05', '2026-11-05')).toBe('2026-11-05')
  })
})

describe("Marking a year's rent as paid", () => {
  test('Only months past their due date are listed', () => {
    const months = monthsToMark({
      tenancies: [
        priced(
          { ...aino, validFrom: '2026-10-01' },
          { rent: rent(['2026-10-01', null, 89000]) },
        ),
      ],
      payments: [pay('2026-12', 10000, '2026-11-20')],
      today: '2026-12-03',
      year: 2026,
    })
    // December is partly paid, but its due date, the 5th, is still ahead.
    expect(months.map((row) => row.month)).toEqual(['2026-10', '2026-11'])
  })

  test('Months without a rent or with nothing to pay are left out', () => {
    const months = monthsToMark({
      tenancies: [
        priced(
          { id: 'aino', validFrom: '2014-01-01', validTo: null, dueDay: 5 },
          {
            rent: rent(['2014-03-01', null, 70000]),
            rentExceptions: [
              { id: 'free', month: '2014-06', amount: 0, note: null },
            ],
          },
        ),
      ],
      payments: [],
      today: '2026-12-22',
      year: 2014,
    })
    expect(months.map((row) => row.month)).toEqual([
      '2014-03',
      '2014-04',
      '2014-05',
      '2014-07',
      '2014-08',
      '2014-09',
      '2014-10',
      '2014-11',
      '2014-12',
    ])
  })

  test('A partly paid month is listed with the rest, oldest first', () => {
    const months = monthsToMark({
      tenancies: [priced(aino, { rent: rent(['2025-03-01', null, 89000]) })],
      payments: [pay('2025-10', 50000, '2025-10-05')],
      today: '2026-12-22',
      year: 2025,
    })
    expect(months.map((row) => [row.month, row.missing, row.dueDate])).toEqual([
      ['2025-03', 89000, '2025-03-05'],
      ['2025-04', 89000, '2025-04-05'],
      ['2025-05', 89000, '2025-05-05'],
      ['2025-06', 89000, '2025-06-05'],
      ['2025-07', 89000, '2025-07-05'],
      ['2025-08', 89000, '2025-08-05'],
      ['2025-09', 89000, '2025-09-05'],
      ['2025-10', 39000, '2025-10-05'],
      ['2025-11', 89000, '2025-11-05'],
      ['2025-12', 89000, '2025-12-05'],
    ])
  })

  test('Two tenancies in one month give a row each, the earlier first', () => {
    const pekka: RentTenancy = {
      id: 'pekka',
      validFrom: '2014-01-01',
      validTo: '2014-06-15',
      dueDay: 5,
    }
    const newer: RentTenancy = {
      id: 'aino',
      validFrom: '2014-06-16',
      validTo: null,
      dueDay: 20,
    }
    const months = monthsToMark({
      tenancies: [
        priced(newer, { rent: rent(['2014-06-16', null, 70000]) }),
        priced(pekka, { rent: rent(['2014-01-01', null, 60000]) }),
      ],
      payments: [],
      today: '2026-12-22',
      year: 2014,
    })
    const june = months.filter((row) => row.month === '2014-06')
    expect(
      june.map((row) => [row.tenancy.id, row.missing, row.dueDate]),
    ).toEqual([
      ['pekka', 30000, '2014-06-05'],
      ['aino', 35000, '2014-06-20'],
    ])
    expect(months.map((row) => row.month)).toEqual(
      [...months.map((row) => row.month)].sort(),
    )
  })
})
