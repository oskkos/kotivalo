import { describe, expect, test } from 'vitest'
import type { FeeOfTenancy } from './fees'
import { stayInside, type TenancyContents } from './inside'

const period = (validFrom: string, validTo: string | null, value: number) => ({
  validFrom,
  validTo,
  value,
})

const fee = (
  id: string,
  ...amounts: ReturnType<typeof period>[]
): FeeOfTenancy => ({
  id,
  kind: 'parking',
  description: null,
  basis: 'fixed',
  amounts,
})

const tenancy = (of: Partial<TenancyContents>): TenancyContents => ({
  validFrom: '2025-03-01',
  rentExceptions: [],
  rent: [],
  occupants: [],
  fees: [],
  paymentMonths: [],
  ...of,
})

const noMoves = { rent: null, occupants: null, fees: [] }

describe('Rent changes stay inside their tenancy', () => {
  test('Moving the start moves the first rent', () => {
    const result = stayInside(
      tenancy({ rent: [period('2025-03-01', null, 89000)] }),
      { validFrom: '2025-03-15', validTo: null },
    )
    expect(result).toEqual({
      ok: true,
      moves: { ...noMoves, rent: { from: '2025-03-01', to: '2025-03-15' } },
    })
  })

  test('Moving the start earlier moves the first rent', () => {
    const result = stayInside(
      tenancy({
        validFrom: '2025-03-15',
        rent: [period('2025-03-15', null, 89000)],
      }),
      { validFrom: '2025-02-15', validTo: null },
    )
    expect(result).toEqual({
      ok: true,
      moves: { ...noMoves, rent: { from: '2025-03-15', to: '2025-02-15' } },
    })
  })

  test('A start after a rent change is refused', () => {
    const result = stayInside(
      tenancy({
        rent: [
          period('2025-03-01', '2026-02-28', 89000),
          period('2026-03-01', null, 92000),
        ],
      }),
      { validFrom: '2026-04-01', validTo: null },
    )
    expect(result).toEqual({
      ok: false,
      reason: 'tenancy_start_after_rent_change',
    })
  })

  test('a later first rent of a migrated tenancy stays unless passed', () => {
    const migrated = tenancy({
      validFrom: '2024-06-01',
      rent: [period('2025-01-01', null, 89000)],
    })
    expect(
      stayInside(migrated, { validFrom: '2024-07-01', validTo: null }),
    ).toEqual({ ok: true, moves: noMoves })
    expect(
      stayInside(migrated, { validFrom: '2025-02-01', validTo: null }),
    ).toEqual({
      ok: true,
      moves: { ...noMoves, rent: { from: '2025-01-01', to: '2025-02-01' } },
    })
    expect(
      stayInside(tenancy({ validFrom: '2024-06-01' }), {
        validFrom: '2025-02-01',
        validTo: null,
      }),
    ).toEqual({ ok: true, moves: noMoves })
  })

  test('a last day before the latest rent period leaves it outside', () => {
    const rents = tenancy({
      validFrom: '2026-03-01',
      rent: [
        period('2026-03-01', '2027-02-28', 89000),
        period('2027-03-01', null, 92000),
      ],
    })
    const ending = (validTo: string | null) =>
      stayInside(rents, { validFrom: '2026-03-01', validTo })
    expect(ending('2027-01-31')).toEqual({
      ok: false,
      reason: 'tenancy_has_rent_after_end',
    })
    expect(ending('2027-03-01').ok).toBe(true)
    expect(ending(null).ok).toBe(true)
  })

  describe('with one-off rents', () => {
    const oneOff = (month: string) => ({
      id: 'e',
      month,
      amount: 0,
      note: null,
    })

    test('Ending before a one-off month is refused', () => {
      expect(
        stayInside(
          tenancy({
            rent: [period('2025-03-01', null, 89000)],
            rentExceptions: [oneOff('2027-02')],
          }),
          { validFrom: '2025-03-01', validTo: '2027-01-31' },
        ),
      ).toEqual({ ok: false, reason: 'tenancy_rent_exception_outside' })
    })

    test('A last rent day inside a one-off month is allowed', () => {
      expect(
        stayInside(
          tenancy({
            rent: [period('2025-03-01', null, 89000)],
            rentExceptions: [oneOff('2027-01')],
          }),
          { validFrom: '2025-03-01', validTo: '2027-01-14' },
        ),
      ).toMatchObject({ ok: true })
    })

    test('A start after a one-off month is refused', () => {
      expect(
        stayInside(
          tenancy({
            rent: [period('2025-03-01', null, 89000)],
            rentExceptions: [oneOff('2025-03')],
          }),
          { validFrom: '2025-04-01', validTo: null },
        ),
      ).toEqual({ ok: false, reason: 'tenancy_rent_exception_outside' })
    })

    test('a start inside the one-off month is allowed', () => {
      expect(
        stayInside(
          tenancy({
            rent: [period('2025-03-01', null, 89000)],
            rentExceptions: [oneOff('2025-03')],
          }),
          { validFrom: '2025-03-20', validTo: null },
        ),
      ).toMatchObject({ ok: true })
    })
  })
})

describe('Occupants and fees stay inside their tenancy', () => {
  test('Moving the start moves the first occupants and fees', () => {
    const result = stayInside(
      tenancy({
        occupants: [period('2025-03-01', null, 2)],
        fees: [
          fee('water', period('2025-03-01', null, 2200)),
          fee('parking', period('2026-02-01', null, 1500)),
        ],
      }),
      { validFrom: '2025-03-15', validTo: null },
    )
    expect(result).toEqual({
      ok: true,
      moves: {
        rent: null,
        occupants: { from: '2025-03-01', to: '2025-03-15' },
        fees: [{ feeId: 'water', from: '2025-03-01', to: '2025-03-15' }],
      },
    })
  })

  test('A start after an occupants change is refused', () => {
    const result = stayInside(
      tenancy({
        occupants: [
          period('2025-03-01', '2026-08-31', 1),
          period('2026-09-01', null, 2),
        ],
      }),
      { validFrom: '2026-10-01', validTo: null },
    )
    expect(result).toEqual({ ok: false, reason: 'tenancy_start_after_change' })
  })

  test('Ending before an occupants change is refused', () => {
    const result = stayInside(
      tenancy({
        occupants: [
          period('2025-03-01', '2027-02-28', 1),
          period('2027-03-01', null, 2),
        ],
      }),
      { validFrom: '2025-03-01', validTo: '2027-01-31' },
    )
    expect(result).toEqual({
      ok: false,
      reason: 'tenancy_has_changes_after_end',
    })
  })

  test("A fee ended after the last day doesn't block ending", () => {
    const parking = tenancy({
      fees: [
        fee(
          'parking',
          period('2026-02-01', '2026-12-31', 1500),
          period('2027-01-01', null, 0),
        ),
      ],
    })
    const ending = (validTo: string | null) =>
      stayInside(parking, { validFrom: '2025-03-01', validTo })
    expect(ending('2026-12-31').ok).toBe(true)
    expect(ending('2026-01-31')).toEqual({
      ok: false,
      reason: 'tenancy_has_changes_after_end',
    })
    expect(ending(null).ok).toBe(true)
  })

  test('Ending before a fee change is refused', () => {
    const result = stayInside(
      tenancy({
        fees: [
          fee(
            'parking',
            period('2026-02-01', '2027-02-28', 1500),
            period('2027-03-01', null, 2000),
          ),
        ],
      }),
      { validFrom: '2025-03-01', validTo: '2027-01-31' },
    )
    expect(result).toEqual({
      ok: false,
      reason: 'tenancy_has_changes_after_end',
    })
  })
})

describe("the order of a tenancy's inside rules", () => {
  const crowded = tenancy({
    paymentMonths: ['2026-05'],
    rent: [
      period('2025-03-01', '2026-02-28', 89000),
      period('2026-03-01', null, 92000),
    ],
    occupants: [
      period('2025-03-01', '2026-02-28', 1),
      period('2026-03-01', null, 2),
    ],
  })

  test('payments outside come first', () => {
    expect(
      stayInside(crowded, { validFrom: '2026-06-01', validTo: null }),
    ).toEqual({ ok: false, reason: 'tenancy_has_payments_outside' })
  })

  test('the rent comes before the occupants and fees', () => {
    expect(
      stayInside(
        { ...crowded, paymentMonths: [] },
        { validFrom: '2026-04-01', validTo: null },
      ),
    ).toEqual({ ok: false, reason: 'tenancy_start_after_rent_change' })
    expect(
      stayInside(
        { ...crowded, paymentMonths: [] },
        { validFrom: '2025-03-01', validTo: '2026-01-31' },
      ),
    ).toEqual({ ok: false, reason: 'tenancy_has_rent_after_end' })
  })
})
