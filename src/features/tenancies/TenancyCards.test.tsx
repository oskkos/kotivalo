import { render, screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import type { FeeOfTenancy } from './fees'
import type { TenancyPeriods } from './month'
import { TenancyCards } from './TenancyCards'
import type { Tenancy } from './tenancy.repository.server'

// The tests' language is English, so the cards are in English.

const base: Tenancy = {
  id: 't1',
  propertyId: 'flat',
  tenantName: 'Aino Koski',
  tenantPhone: null,
  tenantEmail: null,
  tenants: [{ firstName: 'Aino', lastName: 'Koski', phone: null, email: null }],
  contractType: 'open_ended',
  contractMade: '2024-02-12',
  validFrom: '2024-03-01',
  validTo: '2026-12-31',
  termEnd: null,
  dueDay: 5,
  noticeGivenBy: 'tenant',
  noticeDate: '2026-11-22',
}

const fee = (
  id: string,
  kind: 'parking' | 'water',
  amounts: [string, number][],
): FeeOfTenancy => ({
  id,
  kind,
  description: null,
  basis: 'fixed',
  amounts: amounts.map(([validFrom, value], i) => ({
    validFrom,
    validTo:
      i < amounts.length - 1
        ? new Date(Date.parse(amounts[i + 1]?.[0] ?? validFrom) - 86_400_000)
            .toISOString()
            .slice(0, 10)
        : null,
    value,
  })),
})

function setup(
  tenancy: Tenancy,
  periods: TenancyPeriods,
  today = '2027-01-10',
  canRecord = false,
) {
  render(
    <TenancyCards
      tenancy={{ ...tenancy, ...periods }}
      today={today}
      leases={[]}
      canRecord={canRecord}
      contractMark={() => <button type="button">Mark it</button>}
    />,
  )
}

describe('The page of another tenancy', () => {
  test('The values of the last rent day', () => {
    setup(base, {
      rent: [
        { validFrom: '2024-03-01', validTo: '2026-02-28', value: 85000 },
        { validFrom: '2026-03-01', validTo: null, value: 89000 },
      ],
      rentExceptions: [],
      occupants: [{ validFrom: '2024-03-01', validTo: null, value: 1 }],
      fees: [
        fee('f1', 'parking', [
          ['2024-03-01', 1500],
          ['2026-06-01', 0],
        ]),
        fee('f2', 'water', [
          ['2024-03-01', 2000],
          ['2027-01-01', 0],
        ]),
      ],
    })
    const rent = screen.getByRole('region', { name: 'Rent' })
    expect(within(rent).getByText('€890.00 a month')).toBeVisible()
    expect(within(rent).queryByText(/^From 01\/01\/2027/)).toBeNull()
    const fees = screen.getByRole('region', { name: 'Fees on top of the rent' })
    expect(within(fees).getByText('Ended fees')).toBeVisible()
    expect(within(fees).getByText('Water charge')).toBeVisible()
    expect(within(fees).getByText('€20.00/month')).toBeVisible()
    expect(within(fees).queryByText(/^From 01\/01\/2027/)).toBeNull()
    expect(
      within(fees).getByText('Total per month when the tenancy ended'),
    ).toBeVisible()
    expect(within(fees).getByText('€910.00')).toBeVisible()
  })

  test('A last month that is not full', () => {
    setup(
      { ...base, validTo: '2026-12-15' },
      {
        rent: [{ validFrom: '2024-03-01', validTo: null, value: 89000 }],
        rentExceptions: [],
        occupants: [],
        fees: [fee('f1', 'parking', [['2024-03-01', 1500]])],
      },
    )
    const fees = screen.getByRole('region', { name: 'Fees on top of the rent' })
    expect(within(fees).getByText('€905.00')).toBeVisible()
  })

  test("A one-off rent of the last month is the last month's rent", () => {
    setup(base, {
      rent: [{ validFrom: '2024-03-01', validTo: null, value: 89000 }],
      rentExceptions: [
        { id: 'e1', month: '2026-12', amount: 70000, note: null },
      ],
      occupants: [],
      fees: [],
    })
    expect(screen.getByText('Rent for the final month €700.00')).toBeVisible()
  })
})

const noPeriods: TenancyPeriods = {
  rent: [],
  rentExceptions: [],
  occupants: [],
  fees: [],
}

describe('The tenancy page', () => {
  test('A contract made shows its date', () => {
    setup(base, noPeriods)
    expect(screen.getByText('12/02/2024')).toBeVisible()
    expect(screen.queryByText('Contract not made')).toBeNull()
  })
})

describe("Marking a tenancy's contract made", () => {
  test('A contract made has no mark', () => {
    setup(base, noPeriods, undefined, true)
    expect(screen.queryByRole('button', { name: 'Mark it' })).toBeNull()
  })

  test('a contract not made shows it and offers the mark to an owner', () => {
    setup({ ...base, contractMade: null }, noPeriods, undefined, true)
    expect(screen.getByText('Contract not made')).toBeVisible()
    expect(screen.getByText('Not yet')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Mark it' })).toBeVisible()
  })

  test("A member can't mark a contract made", () => {
    setup({ ...base, contractMade: null }, noPeriods)
    expect(screen.getByText('Contract not made')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Mark it' })).toBeNull()
  })
})
