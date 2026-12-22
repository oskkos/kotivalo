import { render, screen, within } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import type { UsageChargePeriods } from './months'
import { UsageChargesPage } from './UsageChargesPage'

// jsdom's browser language is English, so the page is in English.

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
  occupants: [{ validFrom: '2025-03-01', validTo: null, value: 2 }],
}

function setup(
  charges: UsageChargePeriods[],
  role: 'owner' | 'member' = 'owner',
) {
  render(
    <UsageChargesPage
      view={{
        role,
        recording: false,
        canRecord: role === 'owner',
        today: '2026-11-24',
        charges,
        tenancies: [aino],
      }}
      address="Kuusikuja 3 B 12"
      onBack={vi.fn()}
      add={<a href="/new">Add a usage charge</a>}
      change={(c) => <a href={`/c/${c.id}`}>Change</a>}
      addOneOff={<a href="/one-off">Add a one-off month</a>}
      editOneOff={(row, content) => (
        <a href={`/one-off?${row.chargeId}&${row.month}`}>{content}</a>
      )}
    />,
  )
}

describe('The usage charges page', () => {
  test('The usage charges in effect today', () => {
    setup([water, parking])
    const list = screen.getByRole('list', { name: 'Usage charges' })
    const [first, second] = within(list).getAllByRole('listitem')
    expect(first).toHaveTextContent('Water charge')
    expect(first).toHaveTextContent('€44.00/month')
    expect(first).toHaveTextContent('€22.00/occupant/month · 2 occupants')
    expect(second).toHaveTextContent('Parking space')
    expect(second).toHaveTextContent('€15.00/month')
    expect(second).toHaveTextContent('From 01/02/2026')
    expect(within(list).getAllByRole('link', { name: 'Change' })).toHaveLength(
      2,
    )
    expect(
      screen.getByRole('link', { name: 'Add a usage charge' }),
    ).toBeVisible()
  })

  test("the occupants come from the month's first day", () => {
    render(
      <UsageChargesPage
        view={{
          role: 'owner',
          recording: false,
          canRecord: true,
          today: '2026-11-24',
          charges: [water],
          tenancies: [
            {
              validFrom: '2024-01-01',
              validTo: '2026-11-14',
              occupants: [{ validFrom: '2024-01-01', validTo: null, value: 3 }],
            },
            {
              validFrom: '2026-11-15',
              validTo: null,
              occupants: [{ validFrom: '2026-11-15', validTo: null, value: 1 }],
            },
          ],
        }}
        address="Kuusikuja 3 B 12"
        onBack={vi.fn()}
      />,
    )
    expect(screen.getByText('€66.00/month')).toBeVisible()
    expect(
      screen.getByText('€22.00/occupant/month · 3 occupants'),
    ).toBeVisible()
  })

  test('Other shows its description', () => {
    setup([
      {
        ...parking,
        id: 'other',
        kind: 'other',
        description: 'Pyykkitupa',
        periods: [{ validFrom: '2026-01-01', validTo: null, value: 1000 }],
      },
    ])
    expect(screen.getByText('Pyykkitupa')).toBeVisible()
    expect(screen.getByText('€10.00/month')).toBeVisible()
  })

  test('An ended usage charge is listed apart', () => {
    setup([
      water,
      {
        ...parking,
        id: 'sauna',
        kind: 'sauna',
        periods: [
          { validFrom: '2025-03-01', validTo: '2026-05-31', value: 1200 },
          { validFrom: '2026-06-01', validTo: null, value: 0 },
        ],
      },
    ])
    const ended = screen.getByRole('region', { name: 'Ended usage charges' })
    expect(ended).toHaveTextContent('Sauna')
    expect(ended).toHaveTextContent(/Ended 31\/05\/2026/)
    expect(
      within(screen.getByRole('list', { name: 'Usage charges' })).queryByText(
        'Sauna',
      ),
    ).toBeNull()
  })

  test('a usage charge ended twice keeps its first end date', () => {
    setup([
      {
        ...parking,
        id: 'sauna',
        kind: 'sauna',
        periods: [
          { validFrom: '2025-03-01', validTo: '2025-11-30', value: 1200 },
          { validFrom: '2025-12-01', validTo: '2026-02-28', value: 0 },
          { validFrom: '2026-03-01', validTo: null, value: 0 },
        ],
      },
    ])
    const ended = screen.getByRole('region', { name: 'Ended usage charges' })
    expect(ended).toHaveTextContent(/Ended 30\/11\/2025/)
    expect(ended).toHaveTextContent('€12.00')
  })

  test('A flat without usage charges', () => {
    setup([])
    expect(screen.getByText('The flat has no usage charges.')).toBeVisible()
    expect(
      screen.getByRole('link', { name: 'Add a usage charge' }),
    ).toBeVisible()
  })

  test("A member sees the usage charges but can't change them", () => {
    setup(
      [
        {
          ...water,
          exceptions: [
            { id: 'e', month: '2026-03', amount: 1000, note: 'Hyvitys' },
          ],
        },
      ],
      'member',
    )
    expect(screen.getByText('Water charge')).toBeVisible()
    expect(screen.queryByRole('link', { name: 'Change' })).toBeNull()
    expect(
      screen.queryByRole('link', { name: 'Add a usage charge' }),
    ).toBeNull()
    const card = screen.getByRole('region', { name: 'One-off months' })
    expect(card).toHaveTextContent('Water charge · March 2026')
    expect(card).toHaveTextContent('Hyvitys')
    expect(within(card).queryByRole('link')).toBeNull()
    expect(
      screen.queryByRole('link', { name: 'Add a one-off month' }),
    ).toBeNull()
  })

  test('an upcoming change per occupant', () => {
    setup([
      {
        ...water,
        periods: [
          { validFrom: '2026-01-01', validTo: '2026-12-31', value: 2200 },
          { validFrom: '2027-01-01', validTo: null, value: 2400 },
        ],
      },
    ])
    expect(
      screen.getByText('From 01/01/2027: €24.00/occupant/month'),
    ).toBeVisible()
  })
})

describe('The one-off months of the usage charges', () => {
  const oneOff = (
    charge: UsageChargePeriods,
    month: string,
    amount: number,
    note: string | null = null,
  ): UsageChargePeriods => ({
    ...charge,
    exceptions: [
      ...charge.exceptions,
      { id: `${charge.id}-${month}`, month, amount, note },
    ],
  })
  const charges = () => [
    oneOff(water, '2026-03', 1000, 'Hyvitys'),
    oneOff(parking, '2026-05', 0),
  ]

  test('The one-off months of the usage charges', () => {
    setup(charges())
    const card = screen.getByRole('region', { name: 'One-off months' })
    const [first, second] = within(card).getAllByRole('listitem')
    expect(first).toHaveTextContent('Parking space · May 2026')
    expect(first).toHaveTextContent('€0.00')
    expect(first).toHaveTextContent('usually €15.00')
    expect(second).toHaveTextContent('Water charge · March 2026')
    expect(second).toHaveTextContent('€10.00')
    expect(second).toHaveTextContent('usually €44.00')
    expect(second).toHaveTextContent('Hyvitys')
    expect(
      within(card).getByRole('link', { name: 'Add a one-off month' }),
    ).toBeVisible()
    // The charge in effect keeps its periods' amount.
    const list = screen.getByRole('list', { name: 'Usage charges' })
    expect(list).toHaveTextContent('€44.00/month')
  })

  test('an owner opens a listed one-off month', () => {
    setup(charges())
    const card = screen.getByRole('region', { name: 'One-off months' })
    expect(
      within(card).getAllByRole('link', { name: /March 2026/ })[0],
    ).toHaveAttribute('href', '/one-off?water&2026-03')
  })

  test('A usage charge page without one-off months says so', () => {
    setup([water])
    expect(
      within(screen.getByRole('region', { name: 'One-off months' })).getByText(
        'No one-off months.',
      ),
    ).toBeVisible()
  })

  test('a flat without usage charges has no one-off card', () => {
    setup([])
    expect(screen.queryByRole('region', { name: 'One-off months' })).toBeNull()
  })
})
