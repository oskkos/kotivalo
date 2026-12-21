import {
  RouterContextProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from '@tanstack/react-router'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { m } from '#/paraglide/messages.js'
import { overwriteGetLocale, type Locale } from '#/paraglide/runtime.js'
import { amountsOf } from '#/test/statistics'
import type { MonthFigures } from './months'
import { StatisticsPage } from './StatisticsPage'
import type { StatisticsFlat, StatisticsView } from './view'

const router = createRouter({
  routeTree: createRootRoute(),
  history: createMemoryHistory(),
})

const month = (over: Partial<MonthFigures> = {}): MonthFigures => ({
  amounts: amountsOf({ rent_payments: 89000, maintenance_charge: 26000 }),
  days: 30,
  occupied: 30,
  ...over,
})

const flat = (
  streetAddress: string,
  months: MonthFigures[],
  start: string | null = '2026-12',
): StatisticsFlat => ({
  propertyId: streetAddress,
  streetAddress,
  statistics: { start, months },
  trend: null,
})

const baseView = (over: Partial<StatisticsView> = {}): StatisticsView => ({
  today: '2027-03-15',
  hasPlus: true,
  accessible: 1,
  covered: 1,
  holder: { kind: 'own' },
  people: [],
  counts: { own: 1, whole: 1 },
  flats: [flat('Kuusikuja 3 B 12', [month(), month(), month()])],
  leftOut: [],
  ...over,
})

function renderPage(
  view: StatisticsView,
  props: Partial<Parameters<typeof StatisticsPage>[0]> = {},
) {
  const handlers = {
    onPerson: vi.fn(),
    onFlat: vi.fn(),
    onMode: vi.fn(),
  }
  render(
    <RouterContextProvider router={router}>
      <StatisticsPage
        view={view}
        flat={undefined}
        mode="month"
        {...handlers}
        {...props}
      />
    </RouterContextProvider>,
  )
  return handlers
}

describe('The statistics page', () => {
  test('The page of a flat with recorded months', () => {
    renderPage(baseView())
    // Three months of 890 − 260 = 630 €.
    expect(screen.getByTestId('net-sum')).toHaveTextContent('1,890.00')
    expect(
      screen.getByRole('img', { name: /Net result by month/ }),
    ).toBeVisible()
    expect(
      screen.getByRole('img', { name: /Income and costs by month/ }),
    ).toBeVisible()
    expect(screen.getByText('Occupancy rate')).toBeVisible()
    expect(screen.getByText('Costs as a share of income')).toBeVisible()
    expect(screen.getByTestId('statistics-note')).toBeVisible()
  })

  /** The period named under the view choice, in the view `mode`. */
  function periodOf(start: string, count: number, mode: 'month' | 'year') {
    renderPage(
      baseView({
        today: '2026-12-21',
        flats: [
          flat(
            'Kuusikuja 3 B 12',
            Array.from({ length: count }, () => month()),
            start,
          ),
        ],
      }),
      { mode },
    )
    const period = screen.getByTestId('statistics-period')
    expect(
      screen.getByRole('group', { name: 'View' }),
    ).toHaveAccessibleDescription(period.textContent)
    return period.textContent
  }

  test('The period under the view choice', () => {
    expect(periodOf('2025-06', 18, 'month')).toBe('December 2025–November 2026')
    cleanup()
    expect(periodOf('2025-06', 18, 'year')).toBe('June 2025–November 2026')
  })

  test('A period within one year', () => {
    expect(periodOf('2026-03', 9, 'month')).toBe('March–November 2026')
    cleanup()
    expect(periodOf('2026-03', 9, 'year')).toBe('March–November 2026')
  })

  test('A period of one month', () => {
    expect(periodOf('2026-11', 1, 'month')).toBe('November 2026')
    cleanup()
    expect(periodOf('2026-11', 1, 'year')).toBe('November 2026')
  })

  test('The cards do not name the period again', () => {
    renderPage(baseView())
    expect(screen.getAllByText(/December 2026–February 2027/)).toHaveLength(1)
  })

  test('Nothing recorded yet', () => {
    renderPage(
      baseView({
        flats: [flat('Kuusikuja 3 B 12', [], null)],
        leftOut: [
          {
            propertyId: 'Kuusikuja 3 B 12',
            streetAddress: 'Kuusikuja 3 B 12',
            reason: 'nothing_recorded',
          },
        ],
      }),
    )
    expect(screen.getByTestId('no-figures')).toBeVisible()
    expect(screen.queryByTestId('net-sum')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('region', { name: 'Income and costs' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'By year' }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('Not in the figures')).toBeVisible()
  })

  test('A Plus user without flats', () => {
    renderPage(baseView({ accessible: 0, covered: 0, flats: [] }))
    expect(screen.getByRole('link', { name: 'Add a flat' })).toBeVisible()
  })

  test('A free user sees the introduction', () => {
    renderPage(
      baseView({
        hasPlus: false,
        covered: 0,
        flats: [],
        leftOut: [
          {
            propertyId: 'a',
            streetAddress: 'Koivupolku 7 A 4',
            reason: 'no_plus',
          },
        ],
      }),
    )
    expect(screen.getByText('See how your letting is doing')).toBeVisible()
    expect(
      screen.getByText('The statistics come with Kotivalo Plus.'),
    ).toBeVisible()
    expect(screen.queryByTestId('net-sum')).not.toBeInTheDocument()
  })

  test('the flats left out are named with the reason', () => {
    renderPage(
      baseView({
        leftOut: [
          {
            propertyId: 'b',
            streetAddress: 'Rantatie 12 C 30',
            reason: 'no_plus',
          },
        ],
      }),
    )
    const list = screen.getByRole('region', { name: 'Not in the figures' })
    expect(within(list).getByText('Rantatie 12 C 30')).toBeVisible()
    expect(
      within(list).getByText('No Plus subscription covers the flat.'),
    ).toBeVisible()
  })

  test("A member looks at the owner's figures", async () => {
    const { onPerson } = renderPage(
      baseView({
        flats: [],
        people: [{ userId: 'annika', name: 'Annika', flats: 1 }],
        counts: { own: 0, whole: 1 },
      }),
    )
    expect(screen.getByTestId('no-share')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: /Whose figures/ }))
    await userEvent.click(screen.getByRole('radio', { name: /Annika/ }))
    expect(onPerson).toHaveBeenLastCalledWith('annika')
  })

  test('No income in the period', () => {
    renderPage(
      baseView({
        flats: [
          flat(
            'Kuusikuja 3 B 12',
            [month({ amounts: amountsOf({ other_costs: 4000 }) })],
            '2027-02',
          ),
        ],
      }),
    )
    expect(screen.getByText('The period has no income.')).toBeVisible()
    expect(
      screen.queryByText('Costs divided by income'),
    ).not.toBeInTheDocument()
  })

  test('a rate without days shows a dash and says why', () => {
    renderPage(
      baseView({
        flats: [
          flat(
            'Kuusikuja 3 B 12',
            [month({ days: 0, occupied: 0 })],
            '2027-02',
          ),
        ],
      }),
    )
    expect(screen.getByText('The period has no days to count.')).toBeVisible()
  })

  test('two flats have a selector, one flat has none', async () => {
    const { onFlat } = renderPage(
      baseView({
        flats: [
          flat('Kuusikuja 3 B 12', [month()], '2027-02'),
          flat('Rantatie 12 C 30', [month()], '2027-02'),
        ],
      }),
    )
    expect(
      screen.getByText('Choose a flat to see its rent and charges over time.'),
    ).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: /Flat/ }))
    await userEvent.click(
      screen.getByRole('radio', { name: 'Rantatie 12 C 30' }),
    )
    expect(onFlat).toHaveBeenLastCalledWith('Rantatie 12 C 30')
  })

  test('no flat selector for one flat', () => {
    renderPage(baseView())
    expect(screen.queryByText('All flats')).not.toBeInTheDocument()
    expect(
      screen.getByText('The flat has no rent or charge set yet.'),
    ).toBeVisible()
  })

  test('This month is a one-off month', () => {
    renderPage(
      baseView({
        flats: [
          {
            ...flat('Kuusikuja 3 B 12', [month()], '2027-02'),
            trend: {
              from: '2027-01',
              to: '2027-03',
              steps: [
                { month: '2027-01', rent: 89000, charges: 20000 },
                {
                  month: '2027-03',
                  rent: 60000,
                  charges: 20000,
                  rentOneOff: true,
                },
              ],
              rent: { cents: 60000, usual: 89000, change: undefined },
              charges: { cents: 20000, change: undefined },
            },
          },
        ],
      }),
    )
    expect(screen.getByTestId('rent-now')).toHaveTextContent(
      'Rent now€600.00One-off month, usually €890.00',
    )
    expect(screen.getByTestId('charges-now')).toHaveTextContent(
      'Charges now€200.00',
    )
  })

  test('A one-off month in the table', async () => {
    renderPage(
      baseView({
        today: '2027-01-15',
        flats: [
          {
            ...flat('Kuusikuja 3 B 12', [month()]),
            trend: {
              from: '2026-11',
              to: '2027-01',
              steps: [
                { month: '2026-11', rent: 89000, charges: 20000 },
                {
                  month: '2026-12',
                  rent: 60000,
                  charges: 20000,
                  rentOneOff: true,
                },
                { month: '2027-01', rent: 89000, charges: 20000 },
              ],
              rent: { cents: 89000, change: undefined },
              charges: { cents: 20000, change: undefined },
            },
          },
        ],
      }),
    )
    const section = screen.getByRole('region', { name: 'Rent and charges' })
    await userEvent.click(
      within(section).getByRole('button', {
        name: 'Show the figures as a table',
      }),
    )
    const rows = within(section)
      .getAllByRole('row')
      .slice(1)
      .map((row) => row.textContent)
    expect(rows).toEqual([
      'From January 2027€890.00€200.00',
      'December 2026€600.00One-off month€200.00',
      'November 2026€890.00€200.00',
    ])
  })

  test('the view is chosen with the toggle', async () => {
    const { onMode } = renderPage(baseView())
    await userEvent.click(screen.getByRole('button', { name: 'By year' }))
    expect(onMode).toHaveBeenLastCalledWith('year')
  })
})

describe('The figures of a chart as a table', () => {
  afterEach(() => {
    overwriteGetLocale(() => 'en')
  })

  test.each([
    ['fi', 'Tammikuusta 2026 alkaen', 'Tammikuu–joulukuu 2025'],
    ['sv', 'Från januari 2026', 'Januari–december 2025'],
    ['en', 'From January 2026', 'January–December 2025'],
  ] as const satisfies readonly (readonly [Locale, string, string])[])(
    'the period that still holds is open-ended in %s',
    async (locale, open, closed) => {
      overwriteGetLocale(() => locale)
      renderPage(
        baseView({
          today: '2026-12-16',
          flats: [
            {
              ...flat('Kuusikuja 3 B 12', [month()]),
              trend: {
                from: '2025-01',
                to: '2026-12',
                steps: [
                  { month: '2025-01', rent: 89000, charges: 18000 },
                  { month: '2026-01', rent: 92000, charges: 18000 },
                ],
                rent: { cents: 92000, change: 3000 },
                charges: { cents: 18000, change: 0 },
              },
            },
          ],
        }),
      )
      const section = screen.getByRole('region', {
        name: m.statistics_trend_title(),
      })
      await userEvent.click(
        within(section).getByRole('button', {
          name: m.statistics_table_show(),
        }),
      )
      const rows = within(section)
        .getAllByRole('row')
        .slice(1)
        .map((row) => row.querySelector('th')?.textContent)
      expect(rows).toEqual([open, closed])
    },
  )

  test('The name of a yearly chart', () => {
    renderPage(
      baseView({
        today: '2026-12-16',
        flats: [
          flat(
            'Kuusikuja 3 B 12',
            Array.from({ length: 18 }, () => month()),
            '2025-06',
          ),
        ],
      }),
      { mode: 'year' },
    )
    expect(
      screen.getByRole('img', {
        name: 'Net result by year, June 2025–November 2026',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('img', {
        name: 'Income and costs by year, June 2025–November 2026',
      }),
    ).toBeInTheDocument()
  })
})

describe('Income and costs by category', () => {
  test('A partial year by category', () => {
    renderPage(
      baseView({
        today: '2026-12-16',
        flats: [
          flat(
            'Kuusikuja 3 B 12',
            Array.from({ length: 18 }, () => month()),
            '2025-06',
          ),
        ],
      }),
      { mode: 'year' },
    )
    const section = screen.getByRole('region', {
      name: 'Income and costs',
    })
    expect(
      within(section).getByText('2025: June–December 2025 only'),
    ).toBeInTheDocument()
    expect(
      within(section).getByText('2026: January–November 2026 only'),
    ).toBeInTheDocument()
  })

  test.each([
    ['fi', '2025: Vain kesäkuu–joulukuu 2025'],
    ['sv', '2025: Endast juni–december 2025'],
  ] as const)('the first month is in lower case in %s', (locale, text) => {
    overwriteGetLocale(() => locale)
    try {
      renderPage(
        baseView({
          today: '2026-12-16',
          flats: [
            flat(
              'Kuusikuja 3 B 12',
              Array.from({ length: 18 }, () => month()),
              '2025-06',
            ),
          ],
        }),
        { mode: 'year' },
      )
      expect(screen.getAllByText(text)).toHaveLength(2)
    } finally {
      overwriteGetLocale(() => 'en')
    }
  })
})
