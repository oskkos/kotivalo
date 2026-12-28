import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { describe, expect, test, vi } from 'vitest'
import type { Period } from './periods'
import { ChargesPage, type ChargesPageView } from './ChargesPage'

// Links render as plain anchors; the router isn't under test here.
vi.mock('@tanstack/react-router', () => ({
  createLink: () => (props: { children: ReactNode; to: string }) => (
    <a href={props.to}>{props.children}</a>
  ),
}))

const p = (
  validFrom: string,
  validTo: string | null,
  value: number,
): Period<number> => ({ validFrom, validTo, value })

const view: ChargesPageView = {
  role: 'owner',
  canRecord: true,
  today: '2026-11-23',
  amounts: {
    exceptions: {},
    maintenance: [
      p('2025-03-01', '2025-12-31', 20500),
      p('2026-01-01', null, 21400),
    ],
    financing: [
      { id: 'fin', name: null, periods: [p('2025-03-01', null, 8600)] },
    ],
  },
  treatments: [
    { validFrom: '2025-03-01', validTo: null, value: 'capitalised' },
  ],
  tenancies: [{ validFrom: '2025-03-01', validTo: null }],
}

function renderPage(
  overrides: Partial<ChargesPageView> = {},
  year?: number,
  onYear = vi.fn(),
) {
  render(
    <ChargesPage
      view={{ ...view, ...overrides }}
      propertyId="flat"
      address="Kuusikuja 3 B 12"
      year={year}
      onBack={vi.fn()}
      onYear={onYear}
    />,
  )
  return onYear
}

describe('The charges and their months on one page on wide screens', () => {
  test('a column for each charge of the year, and the marks under a month', () => {
    renderPage({
      amounts: {
        maintenance: view.amounts.maintenance,
        financing: [
          {
            id: 'pipes',
            name: 'Pipes',
            periods: [p('2025-03-01', null, 8600)],
          },
          // Not started in 2026: no column.
          { id: 'roof', name: 'Roof', periods: [p('2027-01-01', null, 100)] },
        ],
        exceptions: {
          maintenance: [
            { id: 'e', month: '2026-03', amount: 0, note: 'No charge' },
          ],
        },
      },
    })
    // Shown by CSS from 1200 px, so it is hidden here.
    const rows = within(screen.getByLabelText('Charges by month'))
      .getAllByRole('row', { hidden: true })
      .map((row) => row.textContent)
    expect(rows[0]).toBe('MonthMaintenance chargePipesTotal')
    const march = rows.findIndex((text) => text.startsWith('March'))
    expect(rows[march]).toBe('March€0.00€86.00€86.00')
    expect(rows[march + 1]).toContain('usually €214.00')
    expect(rows[march + 1]).toContain('No charge')
    expect(rows.at(-1)).toBe('All months€2,140.00€946.00€3,086.00')
  })

  test('a charge at 0 has a dash in its column, not an amount', () => {
    renderPage({
      amounts: {
        exceptions: {},
        maintenance: [
          p('2025-03-01', '2026-06-30', 21400),
          p('2026-07-01', null, 0),
        ],
        financing: [
          {
            id: 'lift',
            name: 'Lift',
            periods: [
              p('2025-03-01', '2026-08-31', 2400),
              p('2026-09-01', null, 0),
            ],
          },
        ],
      },
    })
    const rows = within(screen.getByLabelText('Charges by month'))
      .getAllByRole('row', { hidden: true })
      .map((row) => row.textContent)
    expect(rows[1]).toBe('November––€0.00')
    const september = rows.indexOf('September––€0.00')
    expect(rows[september + 1]).toContain('Lift ended')
    expect(rows).toContain('August–€24.00€24.00')
    expect(rows).toContain('June€214.00€24.00€238.00')
  })
})

describe('charges page', () => {
  test('shows the year so far with the estimate and the months newest first', () => {
    renderPage()
    const summary = screen.getByRole('region', { name: 'Charges in 2026' })
    expect(summary).toHaveTextContent('€3,300.00')
    expect(summary).toHaveTextContent('11 months')
    expect(summary).toHaveTextContent('The whole year comes to €3,600.00')
    expect(summary).toHaveTextContent('Maintenance charge€2,354.00')
    expect(summary).toHaveTextContent(
      'Financing chargePlaced in reserve€946.00',
    )
    const months = within(screen.getByRole('list', { name: 'Months' }))
      .getAllByRole('listitem')
      .map((row) => row.textContent)
    expect(months).toHaveLength(11)
    expect(months[0]).toMatch(/^November/)
    expect(months[10]).toMatch(/^January/)
    expect(months[10]).toContain('Maintenance charge changed, was €205.00')
    expect(months[9]).not.toContain('changed')
  })

  test('an earlier year has no estimate', () => {
    renderPage({}, 2025)
    const summary = screen.getByRole('region', { name: 'Charges in 2025' })
    expect(summary).toHaveTextContent('€2,910.00')
    expect(summary).not.toHaveTextContent('whole year')
  })

  test('a year that is not offered falls back to the current year', () => {
    renderPage({}, 2019)
    expect(
      screen.getByRole('region', { name: 'Charges in 2026' }),
    ).toBeVisible()
  })

  test('no estimate in December', () => {
    renderPage({ today: '2026-12-05' })
    expect(
      screen.getByRole('region', { name: 'Charges in 2026' }),
    ).not.toHaveTextContent('whole year')
  })

  test('one financing line per treatment when it changes in the year', () => {
    renderPage({
      treatments: [
        {
          validFrom: '2025-03-01',
          validTo: '2026-06-30',
          value: 'capitalised',
        },
        { validFrom: '2026-07-01', validTo: null, value: 'income_recognised' },
      ],
    })
    const summary = screen.getByRole('region', { name: 'Charges in 2026' })
    expect(summary).toHaveTextContent('Placed in reserve€516.00')
    expect(summary).toHaveTextContent('Recorded as revenue€430.00')
  })

  test('choosing a year reports it', async () => {
    const onYear = renderPage()
    await userEvent.click(screen.getByRole('button', { name: '2025' }))
    expect(onYear).toHaveBeenCalledWith(2025)
  })

  test('without charges an owner gets the button to set them', () => {
    renderPage({ amounts: { exceptions: {}, maintenance: [], financing: [] } })
    expect(screen.getByText('No charges set')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Set charges' })).toHaveAttribute(
      'href',
      '/properties/$propertyId/amounts',
    )
    expect(screen.queryByRole('group', { name: 'Year' })).toBeNull()
  })

  test('without charges a member gets no button', () => {
    renderPage({
      role: 'member',
      canRecord: false,
      amounts: { exceptions: {}, maintenance: [], financing: [] },
    })
    expect(screen.getByText('No charges set')).toBeVisible()
    expect(screen.queryByRole('link', { name: 'Set charges' })).toBeNull()
  })

  test('A line for each financing charge', () => {
    renderPage({
      amounts: {
        exceptions: {},
        maintenance: [p('2026-01-01', null, 21400)],
        financing: [
          {
            id: 'putki',
            name: 'Putkiremontti',
            periods: [p('2025-03-01', null, 8600)],
          },
          {
            id: 'julkisivu',
            name: 'Julkisivu',
            periods: [p('2026-01-01', null, 4200)],
          },
        ],
      },
    })
    const summary = screen.getByRole('region', { name: 'Charges in 2026' })
    expect(summary).toHaveTextContent('€3,762.00')
    expect(summary).toHaveTextContent(
      'PutkiremonttiFinancing charge · Placed in reserve€946.00',
    )
    expect(summary).toHaveTextContent(
      'JulkisivuFinancing charge · Placed in reserve€462.00',
    )
    const months = within(screen.getByRole('list', { name: 'Months' }))
      .getAllByRole('listitem')
      .map((row) => row.textContent)
    expect(months[0]).toContain(
      'Maintenance charge\u00a0€214.00 · Putkiremontti\u00a0€86.00 · Julkisivu\u00a0€42.00',
    )
    expect(months[0]).toContain('€342.00')
    expect(months[10]).toContain('Julkisivu started')
  })

  test('an ended charge is marked and left out of the month', () => {
    renderPage({
      amounts: {
        exceptions: {},
        maintenance: [p('2026-01-01', null, 21400)],
        financing: [
          {
            id: 'hissi',
            name: 'Hissiremontti',
            periods: [
              p('2025-03-01', '2025-12-31', 2400),
              p('2026-01-01', null, 0),
            ],
          },
        ],
      },
    })
    const months = within(screen.getByRole('list', { name: 'Months' }))
      .getAllByRole('listitem')
      .map((row) => row.textContent)
    expect(months[10]).toContain('Hissiremontti ended')
    expect(months[10]).not.toContain('Hissiremontti €')
    expect(
      screen.getByRole('region', { name: 'Charges in 2026' }),
    ).not.toHaveTextContent('Hissiremontti')
  })
})

describe('The charges page', () => {
  test('A one-off month on the charges page', () => {
    renderPage({
      amounts: {
        exceptions: {
          maintenance: [
            {
              id: 'e',
              month: '2026-03',
              amount: 0,
              note: 'Vastikevapaa kuukausi',
            },
          ],
        },
        maintenance: [p('2026-01-01', null, 21400)],
        financing: [],
      },
      treatments: [],
    })
    const summary = screen.getByRole('region', { name: 'Charges in 2026' })
    expect(summary).toHaveTextContent('€2,140.00')
    const rows = within(
      screen.getByRole('list', { name: 'Months' }),
    ).getAllByRole('listitem')
    const month = (name: string) =>
      rows.find((row) => row.textContent.startsWith(name))
    expect(month('March')).toHaveTextContent('€0.00')
    expect(month('March')).toHaveTextContent(
      'Maintenance charge: One-off month, usually €214.00',
    )
    expect(month('March')).toHaveTextContent('Vastikevapaa kuukausi')
    // The marks follow the periods, so no month is a change.
    expect(month('April')).not.toHaveTextContent('changed')
    expect(month('April')).not.toHaveTextContent('One-off')
  })
})

describe('Vacant months on the charges page', () => {
  test('Vacant months on the charges page', () => {
    renderPage({
      amounts: {
        exceptions: {},
        maintenance: [p('2026-01-01', null, 21400)],
        financing: [],
      },
      treatments: [],
      tenancies: [
        { validFrom: '2025-03-01', validTo: '2026-06-15' },
        { validFrom: '2026-09-01', validTo: null },
      ],
    })
    const month = (name: string) =>
      within(screen.getByRole('list', { name: 'Months' }))
        .getAllByRole('listitem')
        .find((row) => row.textContent.startsWith(name))
    for (const name of ['July', 'August']) {
      expect(month(name)).toHaveTextContent('Vacant')
      expect(month(name)).toHaveTextContent('€214.00')
    }
    for (const name of ['June', 'September']) {
      expect(month(name)).not.toHaveTextContent('Vacant')
    }
    expect(
      screen.getByText(
        /Vacant: no tenancy was in force on any day of the month/,
      ),
    ).toBeVisible()
  })
})
