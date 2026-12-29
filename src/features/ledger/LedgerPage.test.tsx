import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ElementType } from 'react'
import { describe, expect, test, vi } from 'vitest'
import type { Period as ValuePeriod } from '#/features/recurring-amounts/periods'
import {
  flatItems,
  type FlatYearInput,
  type SummaryEntry,
} from '#/features/year-summary/summary'
import { LedgerPage } from './LedgerPage'
import { ledgerOfYear } from './ledger'
import type { LedgerView } from './ledger.server'
import { tenantNamed } from '#/test/tenants'

// Links render as plain anchors with their target filled in; the router
// isn't under test here.
vi.mock('@tanstack/react-router', () => ({
  createLink:
    (Component: ElementType) =>
    ({
      to,
      params,
      search,
      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- the router's own, not for the anchor
      resetScroll,
      ...rest
    }: {
      to: string
      params?: Record<string, string>
      search?: Record<string, string | number>
      resetScroll?: boolean
    }) => {
      const path = to.replace(
        /\$(\w+)/g,
        (_match, name: string) => params?.[name] ?? '',
      )
      const query = search
        ? `?${new URLSearchParams(
            Object.entries(search).map(([k, v]) => [k, String(v)]),
          ).toString()}`
        : ''
      return <Component {...rest} href={`${path}${query}`} />
    },
}))

const amount = (
  value: number,
  validFrom = '2025-01-01',
): ValuePeriod<number> => ({
  validFrom,
  validTo: null,
  value,
})

const entry = (
  id: string,
  category: SummaryEntry['category'],
  cents: number,
  date: string,
  improvementDeduction: SummaryEntry['improvementDeduction'] = null,
): SummaryEntry => ({
  id,
  category,
  note: null,
  amount: cents,
  date,
  improvementDeduction,
})

const data: FlatYearInput = {
  propertyId: 'flat',
  housingCompany: { name: null, businessId: null, apartmentNumber: null },
  ownership: [
    {
      validFrom: '2024-06-01',
      validTo: null,
      reason: null,
      shares: [{ userId: 'annika', share: 10000 }],
    },
  ],
  tenancies: [
    {
      id: 't',
      tenants: [tenantNamed('Aino Koski')],
      validFrom: '2025-03-01',
      validTo: null,
      dueDay: 5,
      occupants: [amount(1, '2025-03-01')],
      rentExceptions: [],
      rent: [amount(89000, '2025-03-01')],
      fees: [],
    },
  ],
  payments: [
    { tenancyId: 't', month: '2025-03', amount: 89000, paidOn: '2025-03-03' },
  ],
  entries: [
    entry('ins', 'insurance', 24000, '2025-05-10'),
    entry('imp', 'improvement', 100000, '2025-06-10', 'ten_year'),
    entry('old', 'improvement', 50000, '2024-06-10', 'ten_year'),
  ],
  charges: { exceptions: {}, maintenance: [amount(21400)], financing: [] },
  treatments: [],
  usageCharges: [],
}

function viewOf(
  overrides: Partial<Extract<LedgerView, { ok: true }>> = {},
  input = data,
) {
  const { items, outside } = flatItems(
    input,
    { kind: 'whole' },
    2025,
    '2026-11-24',
  )
  return {
    ok: true,
    today: '2026-11-24',
    property: { id: 'flat', streetAddress: 'Kuusikuja 3 B 12' },
    years: [2024, 2025, 2026],
    year: 2025,
    income: 89000,
    costs: 21400 * 12 + 24000 + 15000,
    net: 89000 - 21400 * 12 - 24000 - 15000,
    capitalised: 72600,
    damageNotCounted: 0,
    treatmentNotSet: [],
    ledger: ledgerOfYear({
      items,
      outside,
      entries: input.entries,
      tenancies: input.tenancies,
      year: 2025,
    }),
    canSetOneOff: false,
    ...overrides,
  } satisfies Extract<LedgerView, { ok: true }>
}

function renderPage(view = viewOf(), onYear = vi.fn(), month?: string) {
  render(
    <LedgerPage
      view={view}
      onBack={vi.fn()}
      onYear={onYear}
      month={month}
      onMonth={vi.fn()}
    />,
  )
  return onYear
}

const monthList = () => screen.getByRole('list', { name: 'Months' })
const monthCard = (name: string) =>
  within(monthList())
    .getByRole('heading', { name })
    .closest('li') as HTMLElement

describe('income and costs page', () => {
  test('shows the totals of the year', () => {
    renderPage()
    const totals = screen.getByRole('region', { name: 'Year 2025' })
    expect(totals).toHaveTextContent('Income€890.00')
    expect(totals).toHaveTextContent('Net result')
    expect(totals).toHaveTextContent(
      'Financing charges placed in reserve€726.00',
    )
  })

  test('shows a month with its rows and sums, calculated rows marked', () => {
    renderPage()
    const march = monthCard('March')
    expect(march).toHaveTextContent('Income€890.00')
    expect(march).toHaveTextContent('Costs€214.00')
    expect(march).toHaveTextContent('Net result€676.00')
    expect(within(march).getByText('Aino')).toBeInTheDocument()
    const charge = within(march).getByText('Maintenance charge').closest('li')
    expect(charge).toHaveTextContent('Calculated')
    expect(charge).toHaveTextContent('€214.00')
    expect(
      screen.getByText(/Calculated: the amount is worked out/),
    ).toBeInTheDocument()
  })

  test('marks the rows left out of the costs', () => {
    renderPage()
    const june = monthCard('June')
    expect(june).toHaveTextContent('Deducted as straight-line depreciation')
    expect(june).toHaveTextContent('€1,000.00')
    expect(june).toHaveTextContent('Costs€214.00')
    expect(screen.getByText(/Marked rows are listed/)).toBeInTheDocument()
  })

  test('lists the tenths under the year', () => {
    renderPage()
    const tenths = screen
      .getByRole('heading', {
        name: 'Straight-line depreciation of improvements',
      })
      .closest('section')
    expect(tenths).not.toBeNull()
    expect(tenths).toHaveTextContent('1/10')
    expect(tenths).toHaveTextContent('2/10')
    expect(tenths).toHaveTextContent('€100.00')
    expect(tenths).toHaveTextContent('€50.00')
  })

  test('says that a year has no income or costs', () => {
    const empty = viewOf({
      year: 2024,
      ledger: { months: [], tenths: [], remainders: [] },
      income: 0,
      costs: 0,
      net: 0,
      capitalised: 0,
    })
    renderPage(empty)
    expect(
      screen.getByRole('heading', { name: 'No income or costs in 2024' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Months' })).toBeNull()
  })

  test('names the months without a treatment, with a link', () => {
    renderPage(viewOf({ treatmentNotSet: ['2025-01', '2025-02'] }))
    expect(screen.getByText(/not been set for 2 months/)).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Set the treatment' }),
    ).toHaveAttribute('href', '/properties/flat/amounts')
  })

  test('each row opens its source', () => {
    renderPage()
    const href = (name: string, within_: HTMLElement) =>
      within(within_).getByText(name).closest('a')?.getAttribute('href')
    expect(href('Aino', monthCard('March'))).toBe(
      '/properties/flat/rent/t/2025-03',
    )
    expect(href('Insurance', monthCard('May'))).toBe(
      '/properties/flat/transactions/ins',
    )
    expect(href('Maintenance charge', monthCard('March'))).toBe(
      '/properties/flat/charges?year=2025',
    )
  })

  test("an owner's charge and usage charge rows open their one-off month form", () => {
    renderPage(
      viewOf(
        { canSetOneOff: true },
        {
          ...data,
          usageCharges: [
            {
              id: 'w',
              kind: 'water',
              basis: 'fixed',
              description: null,
              exceptions: [],
              periods: [amount(2200)],
            },
          ],
        },
      ),
    )
    const href = (name: string) =>
      within(monthCard('March'))
        .getByText(name)
        .closest('a')
        ?.getAttribute('href')
    expect(href('Maintenance charge')).toBe(
      '/properties/flat/amounts/one-off?charge=maintenance&month=2025-03&from=ledger&year=2025',
    )
    expect(href('Water charge')).toBe(
      '/properties/flat/usage-charges/one-off?charge=w&month=2025-03&from=ledger&year=2025',
    )
    expect(href('Aino')).toBe('/properties/flat/rent/t/2025-03')
  })

  test("a member's usage charge row opens the usage charges by month page", () => {
    renderPage(
      viewOf(
        {},
        {
          ...data,
          usageCharges: [
            {
              id: 'w',
              kind: 'water',
              basis: 'fixed',
              description: null,
              exceptions: [],
              periods: [amount(2200)],
            },
          ],
        },
      ),
    )
    expect(
      within(monthCard('March'))
        .getByText('Water charge')
        .closest('a')
        ?.getAttribute('href'),
    ).toBe('/properties/flat/usage-charges/months?year=2025')
  })

  test('choosing a year', async () => {
    const onYear = renderPage()
    await userEvent.click(screen.getByRole('button', { name: '2026' }))
    expect(onYear).toHaveBeenCalledWith(2026)
  })

  test('marks vacant months', () => {
    renderPage()
    expect(monthCard('January')).toHaveTextContent('Vacant')
    expect(monthCard('March')).not.toHaveTextContent('Vacant')
  })
})

describe('The income and costs page as a table on wide screens', () => {
  // jsdom applies no media queries, so the table is hidden here.
  const chosen = () =>
    screen
      .getAllByRole('link', { hidden: true })
      .filter((link) => link.getAttribute('aria-current') === 'true')
      .map((link) => link.textContent)

  test('the newest month is chosen first', () => {
    renderPage()
    expect(chosen()).toEqual(['December'])
  })

  test('the month in the address is chosen', () => {
    renderPage(viewOf(), vi.fn(), '2025-03')
    expect(chosen()).toEqual(['March'])
  })

  test('a month the year does not have gives the newest', () => {
    renderPage(viewOf(), vi.fn(), '2019-03')
    expect(chosen()).toEqual(['December'])
  })
})

describe("How a tenancy's tenants are named", () => {
  test('two tenancies with the same first name are given by full names', () => {
    const [koski] = data.tenancies
    renderPage(
      viewOf(
        {},
        {
          ...data,
          tenancies: [
            { ...koski, validTo: '2025-04-14' },
            {
              ...koski,
              id: 't2',
              tenants: [tenantNamed('Aino Virtanen')],
              validFrom: '2025-04-15',
            },
          ],
          payments: [
            ...data.payments,
            {
              tenancyId: 't2',
              month: '2025-05',
              amount: 89000,
              paidOn: '2025-05-03',
            },
          ],
        },
      ),
    )
    expect(within(monthCard('March')).getByText('Aino Koski')).toBeVisible()
    expect(within(monthCard('May')).getByText('Aino Virtanen')).toBeVisible()
  })
})
