import { describe, expect, test } from 'vitest'
import type { FeeOfTenancy } from './fees'
import { tenancyMonth, type TenancyPeriods } from './month'

const period = (validFrom: string, validTo: string | null, value: number) => ({
  validFrom,
  validTo,
  value,
})

const fee = (
  id: string,
  basis: FeeOfTenancy['basis'],
  ...amounts: ReturnType<typeof period>[]
): FeeOfTenancy => ({
  id,
  kind: id === 'water' ? 'water' : 'parking',
  description: null,
  basis,
  amounts,
})

const periods = (of: Partial<TenancyPeriods>): TenancyPeriods => ({
  rentExceptions: [],
  rent: [],
  occupants: [],
  fees: [],
  ...of,
})

describe('The rent of a tenancy', () => {
  test("The first rent starts on the tenancy's start day", () => {
    const of = periods({ rent: [period('2026-11-15', null, 90000)] })
    const tenancy = { validFrom: '2026-11-15' }
    expect(tenancyMonth(tenancy, of, '2026-11').rent).toBe(90000)
    expect(tenancyMonth(tenancy, of, '2026-10').rent).toBeUndefined()
    expect(tenancyMonth(tenancy, of, '2027-01').rent).toBe(90000)
  })

  test('Each tenancy has its own rent', () => {
    const pekka = { validFrom: '2025-01-01' }
    const aino = { validFrom: '2026-11-15' }
    expect(
      tenancyMonth(
        pekka,
        periods({ rent: [period('2025-01-01', null, 80000)] }),
        '2026-11',
      ).rent,
    ).toBe(80000)
    expect(
      tenancyMonth(
        aino,
        periods({ rent: [period('2026-11-15', null, 90000)] }),
        '2026-11',
      ).rent,
    ).toBe(90000)
  })

  test("a month's rent comes from its first day after the start month", () => {
    const of = periods({
      rent: [
        period('2025-03-15', '2026-02-28', 89000),
        period('2026-03-01', null, 92000),
      ],
    })
    const tenancy = { validFrom: '2025-03-15' }
    expect(tenancyMonth(tenancy, of, '2026-02').rent).toBe(89000)
    expect(tenancyMonth(tenancy, of, '2026-03').rent).toBe(92000)
  })

  test('a migrated tenancy has no rent before its first period', () => {
    const of = periods({ rent: [period('2025-01-01', null, 89000)] })
    const tenancy = { validFrom: '2024-06-01' }
    expect(tenancyMonth(tenancy, of, '2024-06').rent).toBeUndefined()
    expect(tenancyMonth(tenancy, of, '2024-12').rent).toBeUndefined()
    expect(tenancyMonth(tenancy, of, '2025-01').rent).toBe(89000)
  })

  test("A one-off rent replaces the rent periods' amount for its month", () => {
    const of = periods({
      rent: [period('2025-03-01', null, 89000)],
      rentExceptions: [
        { id: 'e', month: '2026-12', amount: 60000, note: 'Remontti' },
      ],
    })
    const tenancy = { validFrom: '2025-03-01' }
    expect(tenancyMonth(tenancy, of, '2026-12')).toMatchObject({
      rent: 60000,
      oneOff: { usual: 89000, note: 'Remontti' },
      total: 60000,
    })
    expect(tenancyMonth(tenancy, of, '2026-11').rent).toBe(89000)
    expect(tenancyMonth(tenancy, of, '2026-11').oneOff).toBeUndefined()
    expect(tenancyMonth(tenancy, of, '2027-01').rent).toBe(89000)
  })

  test('a one-off rent in a month without a rent is ignored', () => {
    const of = periods({
      rent: [period('2026-11-15', null, 90000)],
      rentExceptions: [{ id: 'e', month: '2026-10', amount: 0, note: null }],
    })
    expect(
      tenancyMonth({ validFrom: '2026-11-15' }, of, '2026-10').rent,
    ).toBeUndefined()
  })

  test('the one-off rent is in the start month, and the total adds the fees', () => {
    const of = periods({
      rent: [period('2026-11-15', null, 90000)],
      rentExceptions: [
        { id: 'e', month: '2026-11', amount: 40000, note: null },
      ],
      fees: [fee('parking', 'fixed', period('2026-11-15', null, 1500))],
    })
    const month = tenancyMonth({ validFrom: '2026-11-15' }, of, '2026-11')
    expect(month.rent).toBe(40000)
    expect(month.total).toBe(41500)
  })
})

describe('Occupants of a tenancy', () => {
  test("The first occupants start on the tenancy's start day", () => {
    const of = periods({ occupants: [period('2026-11-15', null, 2)] })
    const tenancy = { validFrom: '2026-11-15' }
    expect(tenancyMonth(tenancy, of, '2026-11').persons).toBe(2)
  })

  test('A change of occupants ends the previous period the day before', () => {
    const of = periods({
      occupants: [
        period('2025-03-01', '2026-08-31', 1),
        period('2026-09-01', null, 2),
      ],
    })
    const tenancy = { validFrom: '2025-03-01' }
    expect(tenancyMonth(tenancy, of, '2026-08').persons).toBe(1)
    expect(tenancyMonth(tenancy, of, '2026-09').persons).toBe(2)
  })
})

describe('Tenant fees are recorded as periods', () => {
  const tenancy = { validFrom: '2025-03-01' }

  test('A per-occupant water fee', () => {
    const of = periods({
      occupants: [
        period('2025-03-01', '2026-08-31', 1),
        period('2026-09-01', null, 2),
      ],
      fees: [fee('water', 'per_occupant', period('2025-03-01', null, 2200))],
    })
    expect(tenancyMonth(tenancy, of, '2026-08').fees).toEqual([
      expect.objectContaining({ id: 'water', perUnit: 2200, amount: 2200 }),
    ])
    expect(tenancyMonth(tenancy, of, '2026-09').fees).toEqual([
      expect.objectContaining({ id: 'water', perUnit: 2200, amount: 4400 }),
    ])
  })

  test('A parking fee taken mid-tenancy', () => {
    const of = periods({
      occupants: [period('2025-03-01', null, 2)],
      fees: [fee('parking', 'fixed', period('2026-02-01', null, 1500))],
    })
    expect(tenancyMonth(tenancy, of, '2026-02').fees).toEqual([
      expect.objectContaining({ id: 'parking', perUnit: 1500, amount: 1500 }),
    ])
    expect(tenancyMonth(tenancy, of, '2026-01').fees).toEqual([])
  })

  test('a fee changing amount follows its own periods', () => {
    const of = periods({
      fees: [
        fee(
          'parking',
          'fixed',
          period('2026-02-01', '2026-12-31', 1500),
          period('2027-01-01', null, 0),
        ),
      ],
    })
    expect(tenancyMonth(tenancy, of, '2026-12').fees[0]?.amount).toBe(1500)
    expect(tenancyMonth(tenancy, of, '2027-01').fees[0]?.amount).toBe(0)
  })

  test('a tenancy without occupants counts one', () => {
    const of = periods({
      fees: [fee('water', 'per_occupant', period('2025-03-01', null, 2200))],
    })
    const month = tenancyMonth(tenancy, of, '2026-02')
    expect(month.persons).toBe(1)
    expect(month.fees[0]?.amount).toBe(2200)
  })
})

describe("a tenancy's month", () => {
  test('the total is the rent and the fees', () => {
    const of = periods({
      rent: [period('2025-03-01', null, 89000)],
      occupants: [period('2025-03-01', null, 2)],
      fees: [
        fee('water', 'per_occupant', period('2025-03-01', null, 2200)),
        fee('parking', 'fixed', period('2025-03-01', null, 1500)),
      ],
    })
    expect(tenancyMonth({ validFrom: '2025-03-01' }, of, '2026-11').total).toBe(
      94900,
    )
  })

  test('no total without a rent, though fees are in effect', () => {
    const of = periods({
      rent: [period('2025-01-01', null, 89000)],
      fees: [fee('parking', 'fixed', period('2024-06-01', null, 1500))],
    })
    const month = tenancyMonth({ validFrom: '2024-06-01' }, of, '2024-08')
    expect(month.total).toBeUndefined()
    expect(month.fees).toHaveLength(1)
  })

  test('the start month reads every value on the start day', () => {
    const of = periods({
      rent: [period('2026-11-15', null, 90000)],
      occupants: [period('2026-11-15', null, 3)],
      fees: [fee('water', 'per_occupant', period('2026-11-15', null, 2000))],
    })
    const month = tenancyMonth({ validFrom: '2026-11-15' }, of, '2026-11')
    expect(month).toEqual({
      rent: 90000,
      persons: 3,
      fees: [expect.objectContaining({ perUnit: 2000, amount: 6000 })],
      total: 96000,
    })
  })
})
