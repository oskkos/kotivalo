import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { clientLog } from '#/lib/client-log'
import { overwriteGetLocale, type Locale } from '#/paraglide/runtime.js'
import { FlatTaxPage } from './FlatTaxPage'
import type { BreakdownLine, RowBreakdown } from './breakdown'
import type { Row, RowNumber } from './summary'
import type { FlatYearPage, FlatYearView } from './view'
import { tenantNamed } from '#/test/tenants'

// The tests' language is English. Links render as plain anchors; the
// router isn't under test here.
vi.mock('@tanstack/react-router', () => ({
  createLink:
    () =>
    (props: {
      children: ReactNode
      to: string
      params?: Record<string, string>
      search?: { person?: string }
      'aria-label'?: string
    }) => (
      <a
        href={Object.entries(props.params ?? {}).reduce(
          (to, [name, value]) => to.replace('$' + name, value),
          props.to,
        )}
        data-person={props.search?.person}
        aria-label={props['aria-label']}
      >
        {props.children}
      </a>
    ),
}))

vi.mock('#/lib/client-log', () => ({
  clientLog: { warn: vi.fn(), info: vi.fn(), error: vi.fn() },
}))

const row = (cents: number, parts: Row['parts'] = []): Row => ({
  cents,
  parts,
})

type Flat = FlatYearPage

const flat = (over: Partial<Flat> = {}): Flat => ({
  rows: {
    '2.1': row(489500, [{ key: 'rent_payments', cents: 489500 }]),
    '2.2': row(141900, [
      { key: 'maintenance_charge', cents: 117700 },
      { key: 'water', cents: 24200 },
    ]),
    '2.3': row(0),
    '2.4': row(67100, [{ key: 'annual_repair', cents: 67100 }]),
    '2.5': row(16500, [
      { key: 'insurance', cents: 9300 },
      { key: 'parking', cents: 7200 },
    ]),
  },
  outside: {
    capitalised: 0,
    improvements: 0,
    improvementRemainder: 0,
    depositDamage: 0,
  },
  details: {
    name: 'As Oy Kuusikuja 3',
    businessId: '0112038-9',
    apartmentNumber: 'B 12',
    tenant: { kind: 'one', name: 'Aino Koski' },
    period: { from: '2025-01-01', to: '2025-09-30' },
    tenancies: [{ name: 'Aino Koski', from: '2025-01-01', to: '2025-09-30' }],
    share: 5000,
  },
  checks: [],
  breakdown: { '2.1': [], '2.2': [], '2.3': [], '2.4': [], '2.5': [] },
  ...over,
})

const view = (
  f: Flat | null = flat(),
): Extract<FlatYearView, { ok: true }> => ({
  ok: true,
  today: '2026-11-25',
  year: 2025,
  property: {
    id: 'kuusikuja',
    streetAddress: 'Kuusikuja 3 B 12',
    postcode: '33100',
    city: 'Tampere',
  },
  holder: { kind: 'own' },
  owners: [],
  former: false,
  flats: [
    {
      propertyId: 'kuusikuja',
      streetAddress: 'Kuusikuja 3 B 12',
      share: 5000,
    },
  ],
  flat: f,
})

/** A row of the form, by its number. */
function rowOf(number: string): HTMLElement {
  const row = document.querySelector<HTMLElement>(`[data-row="${number}"]`)
  if (row === null) {
    throw new Error(`No row ${number}`)
  }
  return row
}

describe('The form 7H page of a flat', () => {
  test('shows the rows with their names, parts and amounts', () => {
    render(<FlatTaxPage view={view()} />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Kuusikuja 3 B 12' }),
    ).toBeVisible()
    const first = within(rowOf('2.1'))
    expect(
      first.getByRole('heading', {
        name: 'Gross rental income (bruttovuokratulot)',
      }),
    ).toBeVisible()
    expect(first.getByText('Rent payments €4,895.00')).toBeVisible()
    expect(first.getByText('€4,895.00')).toBeVisible()
    expect(
      within(rowOf('2.2')).getByText(
        'Maintenance charge (hoitovastike) €1,177.00 · Water charge (usage charge) €242.00',
      ),
    ).toBeVisible()
    expect(
      within(rowOf('2.5')).getByText(
        'Insurance €93.00 · Parking space (usage charge) €72.00',
      ),
    ).toBeVisible()
    expect(within(rowOf('2.3')).getByText('No entries')).toBeVisible()
    expect(screen.queryByText(/case law/)).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Not on form 7H' })).toBeNull()
    expect(screen.getByText(/counted by payment date/)).toBeVisible()
  })

  test('The case law note under row 2.3', () => {
    const rows = {
      ...flat().rows,
      '2.3': row(36300, [{ key: 'financing_charge', cents: 36300 }]),
    }
    render(<FlatTaxPage view={view(flat({ rows }))} />)
    expect(
      within(rowOf('2.3')).getByText(/not always been accepted in case law/),
    ).toBeVisible()
  })

  test('shows what is not on form 7H', () => {
    render(
      <FlatTaxPage
        view={view(
          flat({
            outside: {
              capitalised: 47298,
              improvements: 60000,
              improvementRemainder: 0,
              depositDamage: 0,
            },
          }),
        )}
      />,
    )
    const card = screen.getByRole('region', { name: 'Not on form 7H' })
    expect(within(card).getByText('€472.98')).toBeVisible()
    expect(within(card).getByText('€600.00')).toBeVisible()
  })

  test('shows damage compensation over the repairs as tax-free', () => {
    render(
      <FlatTaxPage
        view={view(
          flat({
            outside: {
              capitalised: 0,
              improvements: 0,
              improvementRemainder: 0,
              depositDamage: 5000,
            },
          }),
        )}
      />,
    )
    const card = screen.getByRole('region', { name: 'Not on form 7H' })
    expect(
      within(card).getByText('Damage compensated from the deposit'),
    ).toBeVisible()
    expect(within(card).getByText('€50.00')).toBeVisible()
    expect(within(card).getByText(/Tax-free compensation/)).toBeVisible()
  })

  test('names the damage compensation as a negative part of row 2.4', () => {
    const rows = {
      ...flat().rows,
      '2.4': row(20000, [
        { key: 'annual_repair', cents: 30000 },
        { key: 'deposit_damage', cents: -10000 },
      ]),
    }
    render(<FlatTaxPage view={view(flat({ rows }))} />)
    expect(
      within(rowOf('2.4')).getByText(/Damage compensated from the deposit/),
    ).toBeVisible()
  })

  test('A flat without a share that year', () => {
    render(<FlatTaxPage view={view(null)} />)
    expect(
      screen.getByRole('heading', { name: 'No ownership share in 2025' }),
    ).toBeVisible()
    expect(
      screen.queryByRole('heading', { name: 'Gross rental income' }),
    ).toBeNull()
  })
})

describe('Flat details for form 7H', () => {
  test('shows the details with the tenancy period and share', () => {
    render(<FlatTaxPage view={view()} />)
    const details = screen.getByRole('region', { name: 'Flat details' })
    expect(within(details).getByText('Aino Koski')).toBeVisible()
    expect(within(details).getByText(/^0?1\/0?1–30\/0?9\/2025$/)).toBeVisible()
    expect(within(details).getByText('50%')).toBeVisible()
    expect(
      within(details).getByText('Not stored in Kotivalo. Enter it in MyTax.'),
    ).toBeVisible()
    expect(
      within(details).queryByRole('button', {
        name: "Copy: Tenant's personal identity code",
      }),
    ).toBeNull()
  })

  test('Missing housing company details', () => {
    render(
      <FlatTaxPage
        view={view(
          flat({
            details: {
              ...flat().details,
              name: null,
              businessId: null,
              apartmentNumber: null,
            },
          }),
        )}
      />,
    )
    for (const detail of [
      'Housing company name',
      'Business ID',
      'Apartment number',
    ]) {
      expect(
        screen.getByRole('link', { name: `Add: ${detail}` }),
      ).toHaveAttribute('href', '/properties/kuusikuja/edit')
      expect(
        screen.queryByRole('button', { name: `Copy: ${detail}` }),
      ).toBeNull()
    }
  })

  test('Several tenancies in the year', () => {
    render(
      <FlatTaxPage
        view={view(
          flat({
            details: {
              ...flat().details,
              tenant: { kind: 'several' },
              period: { from: '2025-01-01', to: '2025-12-31' },
            },
          }),
        )}
      />,
    )
    expect(screen.getByText('Several')).toBeVisible()
  })
})

describe('Checks in the year summary', () => {
  const vacant = (rows: { row: RowNumber; cents: number }[]) =>
    render(
      <FlatTaxPage
        view={view(
          flat({
            checks: [{ kind: 'vacant', months: ['2025-10', '2025-11'], rows }],
          }),
        )}
      />,
    )
  const normal = (text: string) => text.replaceAll('\u00a0', ' ')

  test("The vacant months' costs by row", () => {
    vacant([
      { row: '2.2', cents: 39987 },
      { row: '2.3', cents: 9075 },
      { row: '2.5', cents: 2250 },
    ])
    expect(
      normal(screen.getByText(/^The charges and usage charges/).textContent),
    ).toBe(
      'The charges and usage charges of these months are included in the costs: €399.87 on row 2.2, €90.75 on row 2.3 and €22.50 on row 2.5, total €513.12. They are deductible only if there was an attempt to let the flat.',
    )
  })

  test("One row's vacant months' costs have no total", () => {
    vacant([{ row: '2.2', cents: 73374 }])
    expect(
      normal(screen.getByText(/^The charges and usage charges/).textContent),
    ).toBe(
      'The charges and usage charges of these months are included in the costs: €733.74 on row 2.2. They are deductible only if there was an attempt to let the flat.',
    )
  })

  test('lists each check with its explanation and link', () => {
    render(
      <FlatTaxPage
        view={view(
          flat({
            checks: [
              { kind: 'unpaid', months: ['2025-12'] },
              {
                kind: 'partly_paid',
                months: [{ month: '2025-11', missing: 39000 }],
              },
              { kind: 'treatment_not_set', months: ['2025-01', '2025-02'] },
              {
                kind: 'share_changed',
                on: '2025-07-01',
                from: 5000,
                to: 10000,
              },
            ],
          }),
        )}
      />,
    )
    expect(
      screen.getByRole('heading', { name: 'Rent not recorded: December 2025' }),
    ).toBeVisible()
    expect(
      screen.getByRole('heading', {
        name: 'Rent partly paid: November 2025 (€390.00 outstanding)',
      }),
    ).toBeVisible()
    expect(
      screen.getAllByRole('link', { name: 'Open rent payments' })[0],
    ).toHaveAttribute('href', '/properties/kuusikuja/rent')
    expect(screen.getByRole('link', { name: 'Open charges' })).toHaveAttribute(
      'href',
      '/properties/kuusikuja/amounts',
    )
    expect(
      screen.getByRole('heading', {
        name: 'Financing charge treatment missing for 2 months',
      }),
    ).toBeVisible()
    expect(
      screen.getByRole('heading', {
        name: /^Your share changed on .*: 50% → 100%$/,
      }),
    ).toBeVisible()
  })
})

describe('Copying form 7H values', () => {
  test('copies an amount in the MyTax format and says so', async () => {
    const writeClipboard = vi.fn(() => Promise.resolve())
    render(<FlatTaxPage view={view()} writeClipboard={writeClipboard} />)
    await userEvent.click(screen.getByRole('button', { name: 'Copy row 2.1' }))
    expect(writeClipboard).toHaveBeenCalledWith('4895,00')
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Copied: 4895,00',
    )
  })

  test('copies the share and a text value as shown', async () => {
    const writeClipboard = vi.fn(() => Promise.resolve())
    render(<FlatTaxPage view={view()} writeClipboard={writeClipboard} />)
    await userEvent.click(
      screen.getByRole('button', { name: 'Copy: Ownership share' }),
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Copy: Business ID' }),
    )
    expect(writeClipboard.mock.calls).toEqual([['50'], ['0112038-9']])
  })

  test('says copying failed and logs it without the value', async () => {
    const writeClipboard = vi.fn(() => Promise.reject(new Error('denied')))
    render(<FlatTaxPage view={view()} writeClipboard={writeClipboard} />)
    await userEvent.click(screen.getByRole('button', { name: 'Copy row 2.2' }))
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Copying failed. Type the figure in by hand.',
    )
    expect(clientLog.warn).toHaveBeenCalledWith('year_summary.copy_failed')
  })

  test('says copying failed when the clipboard is missing', async () => {
    // Outside a secure context navigator.clipboard is undefined, so the
    // write throws before it returns a promise.
    const writeClipboard = vi.fn((): Promise<void> => {
      throw new TypeError('navigator.clipboard is undefined')
    })
    render(<FlatTaxPage view={view()} writeClipboard={writeClipboard} />)
    await userEvent.click(screen.getByRole('button', { name: 'Copy row 2.2' }))
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Copying failed. Type the figure in by hand.',
    )
    expect(clientLog.warn).toHaveBeenCalledWith('year_summary.copy_failed')
  })
})

const MIKKO = {
  kind: 'person',
  userId: 'mikko',
  name: 'Mikko Virtanen',
} as const

describe("Another owner's figures", () => {
  test("A co-owner's form 7H page", () => {
    render(
      <FlatTaxPage
        view={{
          ...view(
            flat({
              checks: [
                { kind: 'share_changed', on: '2025-03-01', from: 0, to: 5000 },
              ],
            }),
          ),
          holder: MIKKO,
        }}
      />,
    )
    expect(screen.getByText('Form 7H · 2025 · Mikko Virtanen')).toBeVisible()
    expect(screen.getByText('Share: Mikko Virtanen')).toBeVisible()
    expect(screen.getByText(/may have other rental flats/)).toBeVisible()
    expect(screen.getByText(/The share changed on .*: 0% → 50%/)).toBeVisible()
    expect(screen.queryByText(/Your share changed/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Copy row 2.1' })).toBeVisible()
    expect(screen.getByRole('region', { name: 'Flat details' })).toBeVisible()
    expect(
      screen.getByRole('link', { name: 'Back to the year summary' }),
    ).toHaveAttribute('data-person', 'mikko')
  })

  test('says a person had no share in the flat that year', () => {
    render(<FlatTaxPage view={{ ...view(null), holder: MIKKO }} />)
    expect(
      screen.getByText(
        'Mikko Virtanen had no ownership share in this flat in 2025, so there are no figures for form 7H.',
      ),
    ).toBeVisible()
  })
})

describe("The whole flat's page", () => {
  const wholeView = (): Extract<FlatYearView, { ok: true }> => ({
    ...view(flat({ details: { ...flat().details, share: 10000 } })),
    holder: { kind: 'whole' },
    owners: [
      {
        userId: 'annika',
        name: 'Annika',
        share: 5000,
        income: 244750,
        isYou: true,
      },
      {
        userId: 'mikko',
        name: 'Mikko Virtanen',
        share: 5000,
        income: 244750,
        isYou: false,
      },
    ],
  })

  test('shows the owners and the rows with no copy button and no details', () => {
    render(<FlatTaxPage view={wholeView()} />)
    expect(screen.getByText('The whole flat, for checking')).toBeVisible()
    expect(screen.getByText(/not reported as such/)).toBeVisible()
    const owners = screen.getByRole('region', { name: 'Owners' })
    expect(within(owners).getByText('Annika')).toBeVisible()
    expect(within(owners).getByText('Mikko Virtanen')).toBeVisible()
    expect(within(owners).getAllByText('Share 50%')).toHaveLength(2)
    expect(within(rowOf('2.1')).getByText('€4,895.00')).toBeVisible()
    expect(screen.queryByRole('button', { name: /^Copy/ })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Flat details' })).toBeNull()
  })

  test('Opening an owner from the whole flat', () => {
    render(<FlatTaxPage view={wholeView()} />)
    const owners = screen.getByRole('region', { name: 'Owners' })
    const links = within(owners).getAllByRole('link')
    // The user's own page has no person; another owner's has their id.
    expect(links.map((link) => link.getAttribute('data-person'))).toEqual([
      null,
      'mikko',
    ])
    expect(
      screen.getByRole('link', { name: 'Back to the year summary' }),
    ).toHaveAttribute('data-person', 'whole')
  })
})

describe("A former owner's read-only form 7H page", () => {
  const former = () => ({
    ...view(
      flat({
        details: {
          ...flat().details,
          name: null,
          businessId: null,
          apartmentNumber: null,
        },
        checks: [{ kind: 'unpaid', months: ['2025-12'] }],
      }),
    ),
    former: true,
  })

  test("A former owner's read-only form 7H page", async () => {
    const writeClipboard = vi.fn(() => Promise.resolve())
    render(<FlatTaxPage view={former()} writeClipboard={writeClipboard} />)
    const note = screen.getByRole('note')
    expect(within(note).getByText('Your ownership period')).toBeVisible()
    expect(note).toHaveTextContent(/no longer own the flat/)
    // The Business ID is shown as missing, without an Add button.
    expect(screen.getAllByText('Missing').length).toBeGreaterThan(0)
    expect(screen.queryByRole('link', { name: /^Add/ })).toBeNull()
    // The unpaid rent check has no link to the rent payments.
    expect(
      screen.getByRole('heading', { name: 'Rent not recorded: December 2025' }),
    ).toBeVisible()
    expect(
      screen.queryByRole('link', { name: 'Open rent payments' }),
    ).toBeNull()
    // Every value still has a copy button.
    await userEvent.click(screen.getByRole('button', { name: 'Copy row 2.1' }))
    expect(writeClipboard).toHaveBeenCalledWith('4895,00')
  })

  test('A member sees Add buttons and links', () => {
    const member = view(
      flat({
        details: { ...flat().details, businessId: null },
        checks: [{ kind: 'unpaid', months: ['2025-12'] }],
      }),
    )
    render(<FlatTaxPage view={member} />)
    expect(screen.queryByRole('note')).toBeNull()
    expect(screen.getAllByRole('link', { name: /^Add/ }).length).toBe(1)
    expect(
      screen.getByRole('link', { name: 'Open rent payments' }),
    ).toBeVisible()
  })
})

const inLocale = (locale: Locale) => {
  overwriteGetLocale(() => locale)
}

describe('Rental income after costs', () => {
  test('The rental income after costs of a flat', () => {
    render(<FlatTaxPage view={view()} />)
    const line = within(
      screen.getByRole('heading', { name: 'Rental income after costs' })
        .parentElement?.parentElement ?? document.body,
    )
    expect(line.getByText('Rental income after costs')).toBeVisible()
    expect(line.getByText('Not on form 7H')).toBeVisible()
    expect(line.getByText('€2,640.00')).toBeVisible()
    expect(line.queryByRole('button')).toBeNull()
  })

  test('has no line on the whole flat page', () => {
    render(
      <FlatTaxPage
        view={{ ...view(), holder: { kind: 'whole' }, owners: [] }}
      />,
    )
    expect(document.querySelector('[data-row="net"]')).toBeNull()
  })
})

describe('Finnish originals of tax terms', () => {
  afterEach(() => {
    inLocale('en')
  })

  test('A row name in Swedish', () => {
    inLocale('sv')
    render(<FlatTaxPage view={view()} />)
    const second = within(rowOf('2.2'))
    expect(
      second.getByRole('heading', {
        name: 'Skötselvederlag och vattenavgifter (hoitovastikkeet ja vesimaksut)',
      }),
    ).toBeVisible()
    expect(second.getByText(/^Skötselvederlag \(hoitovastike\) /)).toBeVisible()
  })

  test('No originals in Finnish', () => {
    inLocale('fi')
    render(<FlatTaxPage view={view()} />)
    expect(
      within(rowOf('2.2')).getByRole('heading', {
        name: 'Hoitovastikkeet ja vesimaksut',
      }),
    ).toBeVisible()
    expect(screen.queryByText(/hoitovastikkeet ja vesimaksut\)/)).toBeNull()
  })

  test('A title with a bracket', () => {
    render(
      <FlatTaxPage
        view={view(
          flat({
            outside: {
              capitalised: 36300,
              improvements: 0,
              improvementRemainder: 0,
              depositDamage: 0,
            },
          }),
        )}
      />,
    )
    expect(
      screen.getByText(/Financing charges \(placed in reserve\)/),
    ).toBeVisible()
    expect(screen.getByText('(rahoitusvastikkeet, rahastoitu)')).toBeVisible()
  })

  test('the personal identity code label has its original', () => {
    inLocale('sv')
    render(<FlatTaxPage view={view()} />)
    expect(
      screen.getByText(
        /Hyresgästens personbeteckning \(vuokralaisen henkilötunnus\)/,
      ),
    ).toBeVisible()
  })

  test('copy buttons keep the values of the rows', () => {
    inLocale('sv')
    render(<FlatTaxPage view={view()} />)
    expect(
      screen.getAllByRole('button', { name: /Kopiera/ }).length,
    ).toBeGreaterThan(0)
  })
})

const payment = {
  kind: 'payment',
  date: '2026-02-03',
  month: '2026-01',
  tenancyId: 'aino',
  tenants: [tenantNamed('Aino Virtanen')],
  fromDeposit: false,
  cents: 89000,
} as const

const withBreakdown = (rows: Partial<Record<RowNumber, RowBreakdown>>) =>
  flat({
    breakdown: {
      '2.1': [],
      '2.2': [],
      '2.3': [],
      '2.4': [],
      '2.5': [],
      ...rows,
    },
  })

const rentRow: RowBreakdown = [
  {
    part: 'rent_payments',
    shared: true,
    cents: 44500,
    groups: [{ share: 5000, cents: 89000, lines: [payment] }],
  },
]

describe('The breakdown of a form 7H row', () => {
  test('Rows start closed and copying keeps a row closed', async () => {
    const writeClipboard = vi.fn(() => Promise.resolve())
    render(
      <FlatTaxPage
        view={view(withBreakdown({ '2.1': rentRow }))}
        writeClipboard={writeClipboard}
      />,
    )
    const toggle = within(rowOf('2.1')).getByRole('button', {
      name: /Gross rental income/,
    })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('region', { name: /Breakdown/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Copy row 2.1' }))
    expect(writeClipboard).toHaveBeenCalled()
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('region', { name: /Breakdown/ })).toBeNull()
  })

  test('an open row lists its items and the share line', async () => {
    render(<FlatTaxPage view={view(withBreakdown({ '2.1': rentRow }))} />)
    const toggle = within(rowOf('2.1')).getByRole('button', {
      name: /Gross rental income/,
    })
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const panel = screen.getByRole('region', { name: 'Breakdown of row 2.1' })
    expect(toggle).toHaveAttribute('aria-controls', panel.id)
    const link = within(panel).getByRole('link', {
      name: /Aino Virtanen/,
    })
    expect(link).toHaveAttribute(
      'href',
      '/properties/kuusikuja/rent/aino/2026-01',
    )
    expect(link).toHaveTextContent('January')
    expect(panel).toHaveTextContent('in total')
    expect(panel).toHaveTextContent('€445.00')
    await userEvent.click(toggle)
    expect(screen.queryByRole('region', { name: /Breakdown/ })).toBeNull()
  })

  test('a former owner has no links', async () => {
    const former = { ...view(withBreakdown({ '2.1': rentRow })), former: true }
    render(<FlatTaxPage view={former} />)
    await userEvent.click(
      within(rowOf('2.1')).getByRole('button', { name: /Gross rental income/ }),
    )
    const panel = screen.getByRole('region', { name: 'Breakdown of row 2.1' })
    expect(within(panel).queryByRole('link')).toBeNull()
    expect(panel).toHaveTextContent('Aino Virtanen')
  })

  test('without a share the total stands alone, and entries link to their page', async () => {
    const repairs: RowBreakdown = [
      {
        part: 'annual_repair',
        shared: false,
        cents: 134200,
        groups: [
          {
            share: 10000,
            cents: 134200,
            lines: [
              {
                kind: 'entry',
                date: '2025-04-10',
                id: 'repair',
                category: 'annual_repair',
                note: null,
                cents: 134200,
              },
            ],
          },
        ],
      },
    ]
    render(<FlatTaxPage view={view(withBreakdown({ '2.4': repairs }))} />)
    await userEvent.click(
      within(rowOf('2.4')).getByRole('button', { name: /Expenses for annual/ }),
    )
    const panel = screen.getByRole('region', { name: 'Breakdown of row 2.4' })
    expect(within(panel).getByRole('link')).toHaveAttribute(
      'href',
      '/properties/kuusikuja/transactions/repair',
    )
    expect(panel).toHaveTextContent('in total')
    expect(panel).not.toHaveTextContent('share')
  })

  test("A one-off month in the charges' runs", async () => {
    const run = (
      from: string,
      to: string,
      monthly: number,
      cents: number,
      oneOff?: { note: string | null },
    ): BreakdownLine => ({
      kind: 'run',
      name: null,
      from,
      to,
      monthly,
      cents,
      ...(oneOff && { oneOff }),
    })
    const charges: RowBreakdown = [
      {
        part: 'maintenance_charge',
        shared: false,
        cents: 220000,
        groups: [
          {
            share: 10000,
            cents: 220000,
            lines: [
              run('2025-01', '2025-02', 20000, 40000),
              run('2025-03', '2025-03', 0, 0, {
                note: 'Vastikevapaa kuukausi',
              }),
              run('2025-04', '2025-12', 20000, 180000),
            ],
          },
        ],
      },
    ]
    render(<FlatTaxPage view={view(withBreakdown({ '2.2': charges }))} />)
    await userEvent.click(
      within(rowOf('2.2')).getByRole('button', { name: /Maintenance charges/ }),
    )
    const panel = screen.getByRole('region', { name: 'Breakdown of row 2.2' })
    const lines = within(panel).getAllByRole('listitem')
    const march = lines.find((line) => line.textContent.includes('March'))
    expect(march).toHaveTextContent('€0.00/month')
    expect(march).toHaveTextContent('One-off month')
    expect(march).toHaveTextContent('Vastikevapaa kuukausi')
    // The runs next to it are plain.
    expect(
      lines.filter((line) => line.textContent.includes('One-off month')),
    ).toHaveLength(1)
  })

  describe('damage kept from a deposit', () => {
    const damageLine = {
      kind: 'deposit_damage',
      date: '2027-03-01',
      tenancyId: 'aino',
      tenants: [tenantNamed('Aino Virtanen')],
      cents: 20000,
    } as const
    const damageRow = (
      shared: boolean,
      cents: number,
      damage: { compensation: number; counted: number; outside: number },
    ): RowBreakdown => [
      {
        part: 'deposit_damage',
        shared,
        cents,
        damage,
        groups: [
          { share: shared ? 5000 : 10000, cents: 20000, lines: [damageLine] },
        ],
      },
    ]
    async function openDamage(row: RowBreakdown) {
      render(<FlatTaxPage view={view(withBreakdown({ '2.4': row }))} />)
      await userEvent.click(
        within(rowOf('2.4')).getByRole('button', {
          name: /Expenses for annual/,
        }),
      )
      return screen.getByRole('region', { name: 'Breakdown of row 2.4' })
    }

    test('the share line ends in the compensation, then the cap', async () => {
      const panel = await openDamage(
        damageRow(true, -7500, {
          compensation: 10000,
          counted: 7500,
          outside: 2500,
        }),
      )
      expect(panel).toHaveTextContent('€200.00 in total · share 50% = €100.00')
      expect(panel).toHaveTextContent(
        'Only €75.00 of the damage counts on the row',
      )
      expect(panel).toHaveTextContent('The rest, €25.00, is on the Not on')
      expect(panel).not.toHaveTextContent('-€75.00')
    })

    test('with no annual repairs only the amount outside is shown', async () => {
      const panel = await openDamage(
        damageRow(true, 0, { compensation: 10000, counted: 0, outside: 10000 }),
      )
      expect(panel).toHaveTextContent('None of the damage counts on the row')
      expect(panel).toHaveTextContent('All of it, €100.00, is on the')
      expect(panel).not.toHaveTextContent('0.00 of the damage')
      expect(panel).not.toHaveTextContent('-€0.00')
    })

    test("within the annual repairs the row's amount is shown", async () => {
      const panel = await openDamage(
        damageRow(false, -20000, {
          compensation: 20000,
          counted: 20000,
          outside: 0,
        }),
      )
      expect(panel).toHaveTextContent('€200.00 in total')
      expect(panel).toHaveTextContent('On the row: -€200.00')
      expect(panel).not.toHaveTextContent('Not on form 7H')
    })

    test('with a share change the compensation is at the shares', async () => {
      const panel = await openDamage([
        {
          part: 'deposit_damage',
          shared: true,
          cents: -15000,
          damage: { compensation: 15000, counted: 15000, outside: 0 },
          groups: [
            { share: 5000, cents: 20000, lines: [damageLine] },
            {
              share: 2500,
              cents: 20000,
              lines: [{ ...damageLine, date: '2027-09-01' }],
            },
          ],
        },
      ])
      expect(panel).toHaveTextContent('At the shares: €150.00')
      expect(panel).toHaveTextContent('On the row: -€150.00')
    })
  })

  describe('the lines of a part', () => {
    const open = async (row: RowBreakdown) => {
      render(<FlatTaxPage view={view(withBreakdown({ '2.1': row }))} />)
      await userEvent.click(
        within(rowOf('2.1')).getByRole('button', {
          name: /Gross rental income/,
        }),
      )
      return screen.getByRole('region', { name: 'Breakdown of row 2.1' })
    }
    const rentOf = (
      groups: {
        share: number
        lines: Extract<BreakdownLine, { kind: 'payment' }>[]
      }[],
    ): RowBreakdown => [
      {
        part: 'rent_payments',
        shared: true,
        cents: 44500,
        groups: groups.map((group) => ({
          ...group,
          cents: group.lines.reduce((sum, line) => sum + line.cents, 0),
        })),
      },
    ]

    test('rent kept from a deposit is labelled', async () => {
      const panel = await open(
        rentOf([
          {
            share: 5000,
            lines: [{ ...payment, month: '2025-05', fromDeposit: true }],
          },
        ]),
      )
      expect(panel).toHaveTextContent('From the deposit')
    })

    test("a month of another year names its year, the summary's own doesn't", async () => {
      const panel = await open(
        rentOf([
          {
            share: 5000,
            lines: [
              { ...payment, date: '2025-01-03', month: '2024-12' },
              { ...payment, date: '2025-02-03', month: '2025-01' },
            ],
          },
        ]),
      )
      const links = within(panel).getAllByRole('link')
      expect(links[0]).toHaveTextContent('December 2024')
      expect(links[1]).toHaveTextContent(/January · /)
      expect(links[1]).not.toHaveTextContent('January 2025')
    })

    test('a share that comes back is a group of its own', async () => {
      const errors = vi.spyOn(globalThis.console, 'error')
      const panel = await open(
        rentOf([
          { share: 5000, lines: [{ ...payment, date: '2025-02-03' }] },
          { share: 3333, lines: [{ ...payment, date: '2025-05-03' }] },
          { share: 5000, lines: [{ ...payment, date: '2025-09-03' }] },
        ]),
      )
      expect(within(panel).getAllByRole('link')).toHaveLength(3)
      expect(panel.textContent.match(/in total/g)).toHaveLength(3)
      expect(errors).not.toHaveBeenCalled()
      errors.mockRestore()
    })
  })
})

describe('Ten-year deduction of an improvement', () => {
  const tenths: RowBreakdown = [
    {
      part: 'improvement_tenths',
      shared: true,
      cents: 60000,
      groups: [
        {
          share: 5000,
          cents: 1200000,
          tenth: 120000,
          lines: [
            {
              kind: 'entry',
              date: '2024-09-15',
              id: 'kitchen',
              category: 'improvement',
              note: 'Keittiöremontti',
              cents: 1200000,
              tenth: 3,
            },
          ],
        },
      ],
    },
  ]

  test('the tenths part lists each improvement with its tenth', async () => {
    render(<FlatTaxPage view={view(withBreakdown({ '2.5': tenths }))} />)
    await userEvent.click(
      within(rowOf('2.5')).getByRole('button', { name: /Other costs/ }),
    )
    const panel = screen.getByRole('region', { name: 'Breakdown of row 2.5' })
    expect(
      within(panel).getByText(/Straight-line depreciation of improvements/),
    ).toBeVisible()
    expect(
      within(panel).getByRole('link', {
        name: '15/09/2024 · Keittiöremontti · 3/10',
      }),
    ).toHaveAttribute('href', '/properties/kuusikuja/transactions/kitchen')
    expect(panel).toHaveTextContent(
      '€12,000.00 in total · a tenth €1,200.00 · share 50% = €600.00',
    )
  })

  test('the card shows the improvements and the undeducted tenths with their notes', () => {
    render(
      <FlatTaxPage
        view={view(
          flat({
            outside: {
              capitalised: 0,
              improvements: 60000,
              improvementRemainder: 480000,
              depositDamage: 0,
            },
          }),
        )}
      />,
    )
    const card = screen.getByRole('region', { name: 'Not on form 7H' })
    expect(within(card).getByText('Improvements')).toBeVisible()
    expect(
      within(card).getByText(
        "Not deducted. Added to the flat's acquisition cost.",
      ),
    ).toBeVisible()
    expect(within(card).getByText(/Undeducted improvement costs/)).toBeVisible()
    expect(within(card).getByText('€4,800.00')).toBeVisible()
    expect(
      within(card).getByText(/no longer let or you start using it yourself/),
    ).toBeVisible()
  })

  test('the check before letting names each improvement and opens it', () => {
    const before = flat({
      checks: [
        {
          kind: 'improvement_before_letting',
          entries: [{ id: 'kitchen', date: '2025-04-20', note: null }],
        },
      ],
    })
    const { unmount } = render(<FlatTaxPage view={view(before)} />)
    expect(
      screen.getByRole('heading', {
        name: 'Improvement before letting: 20/04/2025',
      }),
    ).toBeVisible()
    expect(
      screen.getByRole('link', { name: '20/04/2025 · Improvement' }),
    ).toHaveAttribute('href', '/properties/kuusikuja/transactions/kitchen')
    unmount()
    render(<FlatTaxPage view={{ ...view(before), former: true }} />)
    expect(
      screen.queryByRole('link', { name: '20/04/2025 · Improvement' }),
    ).toBeNull()
  })
})

describe('The form 7H page on wide screens', () => {
  test('another flat starts with its rows closed', async () => {
    const first = view(withBreakdown({ '2.1': rentRow }))
    const { rerender } = render(<FlatTaxPage view={first} />)
    const toggle = () =>
      within(rowOf('2.1')).getByRole('button', { name: /Gross rental income/ })
    await userEvent.click(toggle())
    expect(toggle()).toHaveAttribute('aria-expanded', 'true')

    rerender(
      <FlatTaxPage
        view={{ ...first, property: { ...first.property, id: 'rantatie' } }}
      />,
    )
    expect(toggle()).toHaveAttribute('aria-expanded', 'false')
  })
})
