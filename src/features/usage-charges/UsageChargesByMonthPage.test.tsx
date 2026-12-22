import { render, screen, within } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import type { UsageChargePeriods } from './months'
import { UsageChargesByMonthPage } from './UsageChargesByMonthPage'

// jsdom's browser language is English, so the page is in English.
vi.mock('@tanstack/react-router', () => ({
  createLink: () => (props: { children: unknown; to: string }) => (
    <a href={props.to}>{props.children as string}</a>
  ),
}))

const water: UsageChargePeriods = {
  id: 'water',
  kind: 'water',
  basis: 'per_occupant',
  description: null,
  exceptions: [],
  periods: [{ validFrom: '2026-01-01', validTo: null, value: 2200 }],
}
const parking: UsageChargePeriods = {
  id: 'parking',
  kind: 'parking',
  basis: 'fixed',
  description: null,
  exceptions: [],
  periods: [{ validFrom: '2026-02-01', validTo: null, value: 1500 }],
}
const aino = {
  validFrom: '2025-03-01',
  validTo: null,
  occupants: [
    { validFrom: '2025-03-01', validTo: '2026-08-31', value: 1 },
    { validFrom: '2026-09-01', validTo: null, value: 2 },
  ],
}

function setup(
  charges: UsageChargePeriods[],
  role: 'owner' | 'member' = 'owner',
) {
  render(
    <UsageChargesByMonthPage
      view={{
        role,
        canRecord: role === 'owner',
        today: '2026-11-24',
        charges,
        tenancies: [aino],
      }}
      propertyId="flat"
      address="Kuusikuja 3 B 12"
      onBack={vi.fn()}
      onYear={vi.fn()}
    />,
  )
}

describe('The usage charges by month page', () => {
  test("The current year's usage charges by month", () => {
    setup([water, parking])
    const total = screen.getByRole('region', { name: 'Usage charges in 2026' })
    expect(total).toHaveTextContent('€458.00')
    expect(total).toHaveTextContent('Water charge€308.00')
    expect(total).toHaveTextContent('Parking space€150.00')
    const months = within(
      screen.getByRole('list', { name: 'Months' }),
    ).getAllByRole('listitem')
    expect(months[0]).toHaveTextContent('November')
    expect(months[0]).toHaveTextContent('Water charge 2 × €22.00')
    expect(months[0]).toHaveTextContent('€59.00')
    expect(months[2]).toHaveTextContent('September')
    expect(months[2]).toHaveTextContent('Water charge changed, was €22.00')
  })

  test('A member sees the usage charges by month', () => {
    setup([water, parking], 'member')
    expect(
      screen.getByRole('region', { name: 'Usage charges in 2026' }),
    ).toHaveTextContent('€458.00')
  })

  test('A flat without usage charges by month', () => {
    setup([])
    expect(screen.getByText('The flat has no usage charges.')).toBeVisible()
    expect(
      screen.getByRole('link', { name: 'Add usage charges' }),
    ).toBeVisible()
  })

  test('An ended usage charge is not listed at 0', () => {
    const telia: UsageChargePeriods = {
      id: 'telia',
      kind: 'other',
      basis: 'fixed',
      description: 'Telia netti',
      exceptions: [],
      periods: [
        { validFrom: '2025-01-01', validTo: '2025-11-30', value: 1314 },
        { validFrom: '2025-12-01', validTo: null, value: 0 },
      ],
    }
    const netti: UsageChargePeriods = {
      id: 'netti',
      kind: 'other',
      basis: 'fixed',
      description: 'Telia netti',
      exceptions: [],
      periods: [{ validFrom: '2025-12-01', validTo: null, value: 1399 }],
    }
    const view = {
      role: 'owner' as const,
      canRecord: true,
      today: '2026-12-04',
      charges: [telia, netti],
      tenancies: [],
    }
    const props = {
      view,
      propertyId: 'flat',
      address: 'Kuusikuja 3 B 12',
      onBack: vi.fn(),
      onYear: vi.fn(),
    }
    const { rerender } = render(<UsageChargesByMonthPage {...props} />)
    const now = within(
      screen.getByRole('list', { name: 'Months' }),
    ).getAllByRole('listitem')
    expect(now[0]).toHaveTextContent('Telia netti €13.99')
    expect(now[0]).not.toHaveTextContent('€0.00')
    rerender(<UsageChargesByMonthPage {...props} year={2025} />)
    expect(screen.getByRole('list', { name: 'Months' })).toHaveTextContent(
      'Telia netti ended',
    )
  })

  test('A year without usage charges by month', () => {
    render(
      <UsageChargesByMonthPage
        view={{
          role: 'owner',
          canRecord: true,
          today: '2026-12-04',
          charges: [
            {
              id: 'telia',
              kind: 'other',
              basis: 'fixed',
              description: 'Telia netti',
              exceptions: [],
              periods: [
                { validFrom: '2025-01-01', validTo: '2025-11-30', value: 1314 },
                { validFrom: '2025-12-01', validTo: null, value: 0 },
              ],
            },
          ],
          tenancies: [],
        }}
        propertyId="flat"
        address="Kuusikuja 3 B 12"
        onBack={vi.fn()}
        onYear={vi.fn()}
      />,
    )
    expect(
      screen.getByRole('region', { name: 'Usage charges in 2026' }),
    ).toBeVisible()
    expect(
      screen.getByText('There are no usage charges in 2026.'),
    ).toBeVisible()
    expect(screen.queryByRole('list', { name: 'Months' })).toBeNull()
  })
})

describe('Vacant months by month', () => {
  test('Vacant months by month', () => {
    const two = (validFrom: string, validTo: string | null) => ({
      validFrom,
      validTo,
      occupants: [{ validFrom, validTo, value: 2 }],
    })
    render(
      <UsageChargesByMonthPage
        view={{
          role: 'owner',
          canRecord: true,
          today: '2026-11-24',
          charges: [water],
          tenancies: [two('2025-03-01', '2026-06-15'), two('2026-09-01', null)],
        }}
        propertyId="flat"
        address="Kuusikuja 3 B 12"
        onBack={vi.fn()}
        onYear={vi.fn()}
      />,
    )
    const month = (name: string) =>
      within(screen.getByRole('list', { name: 'Months' }))
        .getAllByRole('listitem')
        .find((row) => row.textContent.startsWith(name))
    for (const name of ['July', 'August']) {
      expect(month(name)).toHaveTextContent('Vacant')
      expect(month(name)).toHaveTextContent('€22.00')
    }
    for (const name of ['June', 'September']) {
      expect(month(name)).not.toHaveTextContent('Vacant')
      expect(month(name)).toHaveTextContent('€44.00')
    }
    expect(
      screen.getByText(
        /Vacant: no tenancy was in force on any day of the month/,
      ),
    ).toBeVisible()
  })
})

describe('A one-off month by month', () => {
  test('A one-off month by month', () => {
    const two = {
      ...aino,
      occupants: [{ validFrom: '2025-03-01', validTo: null, value: 2 }],
    }
    render(
      <UsageChargesByMonthPage
        view={{
          role: 'owner',
          canRecord: true,
          today: '2026-11-24',
          charges: [
            {
              ...water,
              exceptions: [
                { id: 'e', month: '2026-03', amount: 1000, note: 'Hyvitys' },
              ],
            },
          ],
          tenancies: [two],
        }}
        propertyId="flat"
        address="Kuusikuja 3 B 12"
        onBack={vi.fn()}
        onYear={vi.fn()}
      />,
    )
    const months = within(
      screen.getByRole('list', { name: 'Months' }),
    ).getAllByRole('listitem')
    const march = months.find((li) => li.textContent.includes('March'))
    const april = months.find((li) => li.textContent.includes('April'))
    expect(march).toHaveTextContent('Water charge €10.00')
    expect(march).toHaveTextContent('One-off month, usually €44.00')
    expect(march).toHaveTextContent('Hyvitys')
    expect(march).not.toHaveTextContent('2 ×')
    expect(april).toHaveTextContent('Water charge 2 × €22.00')
    expect(april).not.toHaveTextContent('changed')
  })
})
