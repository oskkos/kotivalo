import { describe, expect, test } from 'vitest'
import {
  withFeeAmount,
  type FeeAmountChange,
  type FeeOfTenancy,
} from '#/features/tenancies/fees'
import type { TenancyPeriods } from '#/features/tenancies/month'
import { paidMonthsReopened, type PaidByMonth } from './reopened'
import type { RentTenancy } from './status'

const aino: RentTenancy = {
  id: 'aino',
  validFrom: '2025-10-01',
  validTo: '2026-12-31',
  dueDay: 5,
}

const parking: FeeOfTenancy = {
  id: 'parking',
  kind: 'parking',
  description: null,
  basis: 'fixed',
  amounts: [{ validFrom: '2026-02-01', validTo: null, value: 1500 }],
}

const periods = (fees: FeeOfTenancy[] = []): TenancyPeriods => ({
  rent: [{ validFrom: '2025-10-01', validTo: null, value: 85000 }],
  rentExceptions: [],
  occupants: [{ validFrom: '2025-10-01', validTo: null, value: 2 }],
  fees,
})

/** The count for `change` from `fees`, with these payments. */
function reopened(
  fees: FeeOfTenancy[],
  change: FeeAmountChange,
  paid: PaidByMonth,
  tenancy: RentTenancy = aino,
  base: Partial<TenancyPeriods> = {},
) {
  return paidMonthsReopened({
    tenancy,
    before: { ...periods(fees), ...base },
    after: { ...periods(withFeeAmount(fees, change)), ...base },
    paid,
  })
}

const water = {
  fee: {
    kind: 'water' as const,
    description: null,
    basis: 'per_occupant' as const,
  },
  amount: 2200,
  from: '2025-10-01',
}

describe('withFeeAmount', () => {
  test('a new fee gets one open period', () => {
    expect(withFeeAmount([parking], water).at(-1)).toMatchObject({
      kind: 'water',
      basis: 'per_occupant',
      amounts: [{ validFrom: '2025-10-01', validTo: null, value: 2200 }],
    })
  })

  test('a new amount closes the latest period the day before', () => {
    expect(
      withFeeAmount([parking], {
        feeId: 'parking',
        amount: 2000,
        from: '2026-11-01',
      })[0]?.amounts,
    ).toEqual([
      { validFrom: '2026-02-01', validTo: '2026-10-31', value: 1500 },
      { validFrom: '2026-11-01', validTo: null, value: 2000 },
    ])
  })

  test("an amount on the latest period's start corrects it", () => {
    expect(
      withFeeAmount([parking], {
        feeId: 'parking',
        amount: 1800,
        from: '2026-02-01',
      })[0]?.amounts,
    ).toEqual([{ validFrom: '2026-02-01', validTo: null, value: 1800 }])
  })

  test('other fees stay as they are', () => {
    const other = { ...parking, id: 'sauna', kind: 'sauna' as const }
    expect(
      withFeeAmount([parking, other], {
        feeId: 'parking',
        amount: 0,
        from: '2026-11-01',
      })[1],
    ).toBe(other)
  })
})

describe('paidMonthsReopened', () => {
  test('a new fee reopens the months paid without it', () => {
    const paid: PaidByMonth = {}
    for (const month of [
      '2025-10',
      '2025-11',
      '2025-12',
      ...Array.from(
        { length: 11 },
        (_, i) => `2026-${String(i + 1).padStart(2, '0')}`,
      ),
    ]) {
      paid[month] = 85000
    }
    paid['2026-12'] = 89400
    expect(reopened([], water, paid)).toBe(14)
  })

  test('a raised period reopens only the months from its start', () => {
    const paid = { '2026-10': 86500, '2026-11': 86500, '2026-12': 86500 }
    expect(
      reopened(
        [parking],
        { feeId: 'parking', amount: 2000, from: '2026-11-01' },
        paid,
      ),
    ).toBe(2)
  })

  test('a corrected period counts its whole length', () => {
    const paid = { '2026-01': 85000, '2026-02': 86500, '2026-03': 86500 }
    expect(
      reopened(
        [parking],
        { feeId: 'parking', amount: 1800, from: '2026-02-01' },
        paid,
      ),
    ).toBe(2)
  })

  test('an ended fee reopens nothing', () => {
    const paid = { '2026-11': 86500, '2026-12': 86500 }
    expect(
      reopened(
        [parking],
        { feeId: 'parking', amount: 0, from: '2026-11-01' },
        paid,
      ),
    ).toBe(0)
  })

  test('a partial month counts its prorated amount', () => {
    // Ends 15.12.: 15 of 31 days of 85000 + 3000 is 42581 cents.
    const short = { ...aino, validTo: '2026-12-15' }
    const change = { feeId: 'parking', amount: 3000, from: '2026-12-01' }
    expect(reopened([parking], change, { '2026-12': 42581 }, short)).toBe(0)
    expect(reopened([parking], change, { '2026-12': 41855 }, short)).toBe(1)
  })

  test('a one-off rent month counts with its own amount', () => {
    const base = {
      rentExceptions: [
        { id: 'x', month: '2026-12', amount: 40000, note: null },
      ],
    }
    expect(reopened([], water, { '2026-12': 40000 }, aino, base)).toBe(1)
    expect(reopened([], water, { '2026-12': 44400 }, aino, base)).toBe(0)
  })

  test('an overpaid month stays paid', () => {
    expect(reopened([], water, { '2026-11': 90000 })).toBe(0)
  })

  test('a month partly paid already is not counted', () => {
    expect(reopened([], water, { '2026-11': 80000 })).toBe(0)
  })
})
