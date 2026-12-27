import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps, ComponentType, ReactNode } from 'react'
import { describe, expect, test, vi } from 'vitest'
import type { ListedEntry, TransactionsView } from './transactions.server'
import { byMonth, TransactionsPage } from './TransactionsPage'

// jsdom's browser language is English, so the page is in English. Links
// need a router; the linked component with the resolved path is enough.
vi.mock('@tanstack/react-router', () => ({
  createLink:
    (Component: ComponentType<{ href: string; children?: ReactNode }>) =>
    ({
      to,
      params,
      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- the router's own, not for the anchor
      search,
      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- as above
      resetScroll,
      ...rest
    }: {
      to: string
      params?: Record<string, string>
      search?: object
      resetScroll?: boolean
      children?: ReactNode
    }) => (
      <Component
        {...rest}
        href={Object.entries(params ?? {}).reduce(
          (path, [key, value]) => path.replace(`$${key}`, value),
          to,
        )}
      />
    ),
}))

const entry = (
  id: string,
  date: string,
  fields: Partial<ListedEntry> = {},
): ListedEntry => ({
  id,
  type: 'expense',
  category: 'annual_repair',
  improvementDeduction: null,
  amount: 14550,
  date,
  note: null,
  hasReceipt: false,
  createdBy: { id: 'annika', name: 'Annika' },
  loggedByYou: true,
  ...fields,
})

const entries = [
  entry('a', '2026-11-12', {
    note: 'Putkimies, keittiön hana',
    hasReceipt: true,
  }),
  entry('b', '2026-11-03', {
    type: 'income',
    category: 'tenant_water_charge',
    amount: 4000,
  }),
  entry('c', '2026-10-28', { category: 'insurance', amount: 18600 }),
]

const view = (fields: Partial<TransactionsView> = {}): TransactionsView => ({
  role: 'owner',
  property: {
    id: 'flat',
    streetAddress: 'Kuusikuja 3 B 12',
    postcode: '33100',
    city: 'Tampere',
    roomCount: 2,
    floorArea: 485,
  },
  year: 2026,
  years: [2026, 2025],
  entries,
  totals: { income: 4000, expense: 33150 },
  ...fields,
  recording: fields.recording ?? false,
  canRecord: fields.canRecord ?? (fields.role ?? 'owner') === 'owner',
})

function setup(
  value: TransactionsView,
  props: Partial<ComponentProps<typeof TransactionsPage>> = {},
) {
  const user = userEvent.setup()
  const onYear = vi.fn()
  const onCategory = vi.fn()
  const onEntry = vi.fn()
  render(
    <TransactionsPage
      view={value}
      onBack={vi.fn()}
      onYear={onYear}
      onCategory={onCategory}
      onEntry={onEntry}
      {...props}
    />,
  )
  return { user, onYear, onCategory, onEntry }
}

describe('The entries page', () => {
  test('Entries are grouped by month, newest first', () => {
    setup(view())
    const totals = screen.getByRole('region', {
      name: "Totals of the year's entries",
    })
    expect(totals).toHaveTextContent('Income+€40.00')
    expect(totals).toHaveTextContent('Expenses-€331.50')
    const november = within(
      screen.getByRole('region', { name: 'November 2026' }),
    ).getAllByRole('listitem')
    expect(november.map((row) => row.textContent)).toEqual([
      'Annual repair12/11 · Putkimies, keittiön hana-€145.50',
      'Water charges from the tenant03/11+€40.00',
    ])
    expect(
      within(november[0] ?? document.body).getByRole('img', {
        name: 'Receipt attached',
      }),
    ).toBeVisible()
    expect(
      within(screen.getByRole('region', { name: 'October 2026' })).getByText(
        'Insurance',
      ),
    ).toBeVisible()
  })

  test('Choosing an earlier year', async () => {
    const { user, onYear } = setup(view())
    expect(screen.getByRole('button', { name: '2026' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await user.click(screen.getByRole('button', { name: '2025' }))
    expect(onYear).toHaveBeenCalledWith(2025)
  })

  test('A flat without entries', () => {
    setup(
      view({ entries: [], years: [2026], totals: { income: 0, expense: 0 } }),
    )
    expect(
      screen.getByRole('heading', { name: 'No entries for 2026' }),
    ).toBeVisible()
    expect(screen.queryByRole('listitem')).toBeNull()
  })

  test("A member sees the entries but can't add them", () => {
    setup(view({ role: 'member' }))
    expect(
      within(screen.getByRole('region', { name: 'November 2026' })).getByText(
        'Annual repair',
      ),
    ).toBeVisible()
    expect(
      screen.getByText(/You can't record anything for this flat\./),
    ).toBeVisible()
    expect(screen.queryByRole('link', { name: /New entry/ })).toBeNull()
  })

  test('an owner of a read-only flat sees the entries but adds nothing', () => {
    setup(view({ canRecord: false }))
    expect(
      within(screen.getByRole('region', { name: 'November 2026' })).getByText(
        'Annual repair',
      ),
    ).toBeVisible()
    expect(screen.queryByRole('link', { name: /New entry/ })).toBeNull()
    expect(
      screen.getByText(
        "The flat is read-only, so you can't add to or change its data.",
      ),
    ).toBeVisible()
  })

  test('the note links to the charges page', () => {
    setup(view())
    expect(screen.getByRole('link', { name: 'Charges' })).toHaveAttribute(
      'href',
      '/properties/flat/amounts',
    )
  })
})

// jsdom applies no media queries, so the table is hidden here.
describe('The entries as a table on wide screens', () => {
  const rows = () =>
    screen
      .getAllByRole('row', { hidden: true })
      .map((row) =>
        within(row)
          .queryAllByRole('cell', { hidden: true })
          .map((cell) => cell.textContent),
      )
      .slice(1)
  const listed = [
    entry('a', '2026-11-12', { note: 'Putkimies', hasReceipt: true }),
    entry('b', '2026-06-18', {
      category: 'insurance',
      amount: 9800,
      loggedByYou: false,
      createdBy: { id: 'jussi', name: 'Jussi Laine' },
    }),
  ]

  test('each entry has a row, and the last one is their sum', () => {
    setup(view({ entries: listed }))
    expect(rows()).toEqual([
      ['Annual repair', 'Putkimies', 'You', '', '-€145.50'],
      ['Insurance', '', 'Jussi Laine', '–', '-€98.00'],
      ['', '', '', '', '-€243.50'],
    ])
  })

  test('one category has its own rows and sum', () => {
    setup(view({ entries: listed }), { category: 'insurance' })
    expect(rows()).toEqual([
      ['Insurance', '', 'Jussi Laine', '–', '-€98.00'],
      ['', '', '', '', '-€98.00'],
    ])
    expect(
      screen.getByRole('button', { name: 'Insurance (1)', hidden: true }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  test('one category in the whole year has no choice', () => {
    setup(view({ entries: listed.slice(0, 1) }))
    expect(
      screen.queryByRole('group', { name: 'Show by category', hidden: true }),
    ).toBeNull()
  })
})

describe("An entry's details beside the entries on wide screens", () => {
  test('a phone has the open entry without the list', () => {
    setup(view(), {
      selected: { id: 'a', details: <h1 id="entry-details-title">Expense</h1> },
    })
    expect(screen.getByRole('region', { name: 'Expense' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Entries' })).toBeNull()
    expect(screen.queryByRole('link', { name: /New entry/ })).toBeNull()
    expect(
      screen
        .getAllByRole('link', { hidden: true })
        .filter((link) => link.getAttribute('aria-current') === 'true')
        .map((link) => link.textContent),
    ).toEqual(['12/11/2026'])
  })
})

describe('byMonth', () => {
  test('keeps the order and starts a group per month', () => {
    expect(
      byMonth(entries).map((group) => [group.key, group.entries.length]),
    ).toEqual([
      ['2026-11', 2],
      ['2026-10', 1],
    ])
  })
})
