import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { describe, expect, test, vi } from 'vitest'
import type { FlatCard, YearSummaryView } from './view'
import { YearSummaryPage } from './YearSummaryPage'

vi.mock('./functions', () => ({ getYearSummaryPdf: vi.fn() }))

// jsdom's browser language is English. Links render as plain anchors with
// the address the router would build; the router isn't under test here.
vi.mock('@tanstack/react-router', () => ({
  createLink:
    () =>
    (props: {
      children: ReactNode
      to: string
      params?: { propertyId: string }
      search?: { year: number; person?: string }
    }) => (
      <a
        href={
          props.params === undefined || props.search === undefined
            ? props.to
            : `${props.to.replace('$propertyId', props.params.propertyId)}?year=${String(props.search.year)}${props.search.person ? `&person=${props.search.person}` : ''}`
        }
      >
        {props.children}
      </a>
    ),
}))
const card = (over: Partial<FlatCard> = {}): FlatCard => ({
  propertyId: 'kuusikuja',
  streetAddress: 'Kuusikuja 3 B 12',
  housingCompanyName: 'As Oy Kuusikuja 3',
  businessId: '0112038-9',
  share: 5000,
  income: 489500,
  costs: 225500,
  rows: {
    '2.1': 489500,
    '2.2': 141900,
    '2.3': 0,
    '2.4': 67100,
    '2.5': 16500,
  },
  checks: [],
  owners: [],
  ...over,
})

const view = (over: Partial<YearSummaryView> = {}): YearSummaryView => ({
  today: '2026-11-25',
  year: 2025,
  years: [2024, 2025, 2026],
  holder: { kind: 'own' },
  people: [],
  counts: { own: 1, whole: 1 },
  flats: [card()],
  notIncluded: [],
  ...over,
})

function renderPage(v: YearSummaryView, onYear = vi.fn(), onPerson = vi.fn()) {
  render(
    <YearSummaryPage
      view={v}
      onYear={onYear}
      onPerson={onPerson}
      onFlat={vi.fn()}
      bottomNav={null}
    />,
  )
  return onYear
}

/** The links of the flats' cards: the tax help card's link is not one. */
const flatLinks = () =>
  screen
    .getAllByRole('link')
    .filter((link) => link.getAttribute('href') !== '/year-summary/ask')

const MIKKO = {
  kind: 'person',
  userId: 'mikko',
  name: 'Mikko Virtanen',
} as const

describe('The tax help card on the Taxes page', () => {
  test('Opening the tax help from Taxes', () => {
    renderPage(view())

    const link = screen.getByRole('link', { name: /Ask about taxes/ })
    expect(link).toHaveAttribute('href', '/year-summary/ask')
    expect(link).toHaveTextContent(
      "The answers come from the Tax Administration's guidance.",
    )
    // Above the flat's card.
    const hrefs = screen
      .getAllByRole('link')
      .map((each) => each.getAttribute('href'))
    expect(hrefs[0]).toBe('/year-summary/ask')
  })

  test('The card without flats', () => {
    renderPage(view({ years: [], flats: [] }))

    const link = screen.getByRole('link', { name: /Ask about taxes/ })
    const empty = screen.getByRole('heading', {
      name: 'No ownership share in 2025',
    })
    expect(
      link.compareDocumentPosition(empty) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })
})

describe('The year summary page', () => {
  test('shows a card per flat in address order with its figures', () => {
    renderPage(
      view({
        flats: [
          card({ propertyId: 'r', streetAddress: 'Rantatie 15 C 21' }),
          card(),
        ],
      }),
    )
    const links = flatLinks()
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/year-summary/kuusikuja?year=2025',
      '/year-summary/r?year=2025',
    ])
    const first = links[0]
    expect(within(first).getByText('Kuusikuja 3 B 12')).toBeVisible()
    expect(
      within(first).getByText('As Oy Kuusikuja 3 · Business ID 0112038-9'),
    ).toBeVisible()
    expect(within(first).getByText('Your share 50%')).toBeVisible()
    expect(within(first).getByText('€4,895.00')).toBeVisible()
    expect(within(first).getByText('€2,255.00')).toBeVisible()
  })

  test('names missing housing company details and the checks as chips', () => {
    renderPage(
      view({
        flats: [
          card({
            housingCompanyName: null,
            businessId: null,
            checks: [
              { kind: 'unpaid', months: ['2025-12'] },
              {
                kind: 'vacant',
                months: ['2025-10', '2025-11', '2025-12'],
                rows: [{ row: '2.2', cents: 73374 }],
              },
              {
                kind: 'details_missing',
                missing: ['name', 'business_id', 'apartment_number'],
              },
              {
                kind: 'share_changed',
                on: '2025-07-01',
                from: 5000,
                to: 10000,
              },
              {
                kind: 'improvement_before_letting',
                entries: [{ id: 'e', date: '2025-04-20', note: null }],
              },
            ],
          }),
        ],
      }),
    )
    expect(
      within(flatLinks()[0]).getByText('Improvement before letting'),
    ).toBeVisible()
    expect(
      screen.queryByText('Housing company and Business ID missing'),
    ).toBeNull()
    for (const text of [
      'Rent not recorded for 1 month',
      'Vacant 3 months',
      'Housing company details missing',
    ]) {
      expect(within(flatLinks()[0]).getByText(text)).toBeVisible()
    }
    expect(
      within(flatLinks()[0]).getByText(/^Share changed 0?1\/0?7$/),
    ).toBeVisible()
  })

  test('shows a chip for each share change', () => {
    renderPage(
      view({
        flats: [
          card({
            checks: [
              { kind: 'share_changed', on: '2025-03-01', from: 0, to: 5000 },
              {
                kind: 'share_changed',
                on: '2025-09-01',
                from: 5000,
                to: 10000,
              },
            ],
          }),
        ],
      }),
    )
    expect(within(flatLinks()[0]).getAllByText(/^Share changed/)).toHaveLength(
      2,
    )
  })

  test('names the flats not included and what the figures leave out', () => {
    renderPage(
      view({
        notIncluded: [
          { propertyId: 'p', streetAddress: 'Pyynikintie 5 A 3' },
          { propertyId: 'h', streetAddress: 'Hallilantie 12 B 8' },
        ],
      }),
    )
    expect(
      screen.getByText(
        'Not included: Hallilantie 12 B 8 and Pyynikintie 5 A 3, because you had no ownership share in them in 2025.',
      ),
    ).toBeVisible()
    expect(screen.getByText(/leave out loan interest/)).toBeVisible()
    // Improvements are counted now.
    expect(screen.queryByText(/do not yet include improvements/)).toBeNull()
  })

  test('says there was no share in any flat', () => {
    renderPage(
      view({
        years: [],
        flats: [],
        notIncluded: [{ propertyId: 'k', streetAddress: 'Kuusikuja 3 B 12' }],
      }),
    )
    expect(
      screen.getByRole('heading', { name: 'No ownership share in 2025' }),
    ).toBeVisible()
    expect(flatLinks()).toEqual([])
    expect(screen.queryByRole('link', { name: 'Add flat' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Previous year' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next year' })).toBeDisabled()
  })

  test('A card without housing company details', () => {
    renderPage(
      view({
        flats: [
          card({
            housingCompanyName: null,
            businessId: null,
            checks: [
              {
                kind: 'details_missing',
                missing: ['name', 'business_id', 'apartment_number'],
              },
            ],
          }),
        ],
      }),
    )
    expect(
      within(flatLinks()[0]).getByText('Housing company details missing'),
    ).toBeVisible()
    expect(
      screen.queryByText('Housing company and Business ID missing'),
    ).toBeNull()
  })

  test("A card with only the housing company's name", () => {
    renderPage(
      view({
        flats: [
          card({
            housingCompanyName: 'As Oy Kuusikuja 3',
            businessId: null,
            checks: [{ kind: 'details_missing', missing: ['business_id'] }],
          }),
        ],
      }),
    )
    expect(
      within(flatLinks()[0]).getByText(
        'As Oy Kuusikuja 3 · Business ID missing',
      ),
    ).toBeVisible()
    expect(
      within(flatLinks()[0]).getByText('Housing company details missing'),
    ).toBeVisible()
  })

  test('A user without flats is offered to add one', () => {
    renderPage(view({ years: [], flats: [], notIncluded: [] }))
    expect(screen.getByRole('link', { name: 'Add flat' })).toHaveAttribute(
      'href',
      '/properties/new',
    )
  })

  test('moves between years and disables the buttons at the ends', async () => {
    const onYear = renderPage(view({ year: 2024 }))
    expect(screen.getByRole('button', { name: 'Previous year' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Next year' }))
    expect(onYear).toHaveBeenCalledWith(2025)
  })

  test('names the months counted in the current year', () => {
    renderPage(view({ year: 2026 }))
    expect(screen.getByText('January–November')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Next year' })).toBeDisabled()
  })
})

describe('Choosing whose figures', () => {
  test('shows no selector without other owners', () => {
    renderPage(view())
    expect(
      screen.queryByRole('button', { name: /Whose figures/ }),
    ).not.toBeInTheDocument()
  })

  test("shows another owner's cards with the share, the band and the note", () => {
    renderPage(
      view({
        holder: MIKKO,
        people: [{ userId: 'mikko', name: 'Mikko Virtanen', flats: 1 }],
        notIncluded: [{ propertyId: 'k', streetAddress: 'Koivupolku 7 A 4' }],
      }),
    )
    expect(screen.getByText('Share: Mikko Virtanen · 1 flat')).toBeVisible()
    expect(screen.getByText('Shared flats only')).toBeVisible()
    expect(screen.getByText(/may have other rental flats/)).toBeVisible()
    expect(within(flatLinks()[0]).getByText('Share 50%')).toBeVisible()
    expect(
      screen.getByText(
        'Not included: Koivupolku 7 A 4, because Mikko Virtanen had no ownership share in it in 2025.',
      ),
    ).toBeVisible()
    expect(flatLinks()[0]).toHaveAttribute(
      'href',
      '/year-summary/kuusikuja?year=2025&person=mikko',
    )
  })

  test("shows the whole flats' owners on the cards and the note", () => {
    renderPage(
      view({
        holder: { kind: 'whole' },
        people: [{ userId: 'mikko', name: 'Mikko Virtanen', flats: 1 }],
        flats: [
          card({
            share: 10000,
            owners: [
              { name: 'Annika', share: 5000, isYou: true },
              { name: 'Mikko Virtanen', share: 5000, isYou: false },
            ],
          }),
        ],
      }),
    )
    expect(screen.getByText("All owners' shares · 1 flat")).toBeVisible()
    expect(screen.getByText(/are not reported as such/)).toBeVisible()
    expect(
      within(flatLinks()[0]).getByText('Annika 50% · Mikko Virtanen 50%'),
    ).toBeVisible()
    expect(flatLinks()[0]).toHaveAttribute(
      'href',
      '/year-summary/kuusikuja?year=2025&person=whole',
    )
  })

  test('says a person had no share that year and keeps the selector', async () => {
    // As the server lists a chosen person without a share in the year.
    renderPage(
      view({
        holder: MIKKO,
        people: [{ userId: 'mikko', name: 'Mikko Virtanen', flats: 0 }],
        flats: [],
      }),
    )
    expect(
      screen.getByRole('heading', { name: 'No ownership share in 2025' }),
    ).toBeVisible()
    expect(
      screen.getByText(
        'In 2025, Mikko Virtanen had no ownership share in any of the flats you see.',
      ),
    ).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: /Whose figures/ }))
    expect(
      within(screen.getByRole('dialog')).getByRole('radio', {
        name: /Mikko Virtanen/,
      }),
    ).toBeChecked()
  })

  test('keeps the selector for the whole flats without other owners', () => {
    renderPage(view({ holder: { kind: 'whole' }, people: [] }))
    expect(screen.getByRole('button', { name: /Whose figures/ })).toBeVisible()
  })
})

describe('Downloading the year summary as a PDF', () => {
  test('The button is under the intro card when there are flats', () => {
    renderPage(view())
    expect(screen.getByRole('button', { name: 'Download PDF' })).toBeVisible()
  })

  test('No PDF without flats in the summary', () => {
    renderPage(view({ flats: [], counts: { own: 0, whole: 1 } }))
    expect(screen.queryByRole('button', { name: 'Download PDF' })).toBeNull()
  })
})

const estimateCard = () =>
  screen.getByRole('region', { name: 'Rental income after costs' })

describe('Rental income after costs', () => {
  test('shows the cards summed with the rental income after costs', () => {
    renderPage(
      view({
        flats: [
          card(),
          card({
            propertyId: 'r',
            streetAddress: 'Rantatie 15 C 21',
            income: 381600,
            costs: 224800,
          }),
        ],
      }),
    )
    const box = within(estimateCard())
    expect(box.getByText('€8,711.00')).toBeVisible()
    expect(box.getByText('€4,503.00')).toBeVisible()
    expect(box.getByText('€4,208.00')).toBeVisible()
  })

  test('No card without flats', () => {
    renderPage(view({ flats: [] }))
    expect(
      screen.queryByRole('region', { name: 'Rental income after costs' }),
    ).not.toBeInTheDocument()
  })
})

describe('The capital income tax estimate', () => {
  test('shows the estimate of the own share with its note', () => {
    renderPage(view({ flats: [card({ income: 871100, costs: 450300 })] }))
    const box = within(estimateCard())
    expect(box.getByText('approx. €1,262')).toBeVisible()
    expect(box.getByText(/loan interest/)).toBeVisible()
    expect(box.getByText(/34%/)).toBeVisible()
  })

  test('No estimate for another owner', () => {
    renderPage(view({ holder: MIKKO, people: [{ ...MIKKO, flats: 1 }] }))
    const box = within(estimateCard())
    expect(box.getByText('€2,640.00')).toBeVisible()
    expect(box.queryByText(/approx\./)).not.toBeInTheDocument()
    expect(box.getByText(/other capital income/)).toBeVisible()
  })

  test('No estimate for the whole flats', () => {
    renderPage(view({ holder: { kind: 'whole' } }))
    const box = within(estimateCard())
    expect(box.queryByText(/approx\./)).not.toBeInTheDocument()
    expect(box.getByText(/for each owner separately/)).toBeVisible()
  })
})

describe('A rental loss in the estimate', () => {
  test('A loss in the year', () => {
    renderPage(view({ flats: [card({ income: 178000, costs: 302000 })] }))
    const box = within(estimateCard())
    expect(box.getByText('-€1,240.00')).toBeVisible()
    expect(box.queryByText(/approx\./)).not.toBeInTheDocument()
    expect(box.getByText(/deducted from other capital income/)).toBeVisible()
    expect(
      box.getByText(
        /below market rent, a loss from letting it can't be deducted/,
      ),
    ).toBeVisible()
  })
})

describe('What to remember on the tax return', () => {
  const reminders = () =>
    screen.queryByRole('region', { name: 'Remember on your tax return' })
  const shown = () => {
    const card = reminders()
    if (card === null) {
      throw new Error('The reminders are not shown')
    }
    return card
  }

  test('The reminders of a finished year', () => {
    renderPage(view())
    const box = within(shown())
    expect(box.getByText('Your own costs')).toBeVisible()
    expect(box.getByText("The loan's purpose")).toBeVisible()
    expect(box.getByText("The loan's other costs")).toBeVisible()
    expect(
      box.getByText(/not in the figures or the tax estimate/),
    ).toBeVisible()
    expect(
      box.getByText(
        /below market rent \(käypä vuokra\), .* report the loan's interest under Other debt/,
      ),
    ).toBeVisible()
    expect(
      box.getByText(/below market rent, they can't be deducted either/),
    ).toBeVisible()
    expect(
      estimateCard().compareDocumentPosition(shown()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  test('No reminders in the current year', () => {
    renderPage(view({ year: 2026 }))
    expect(estimateCard()).toBeVisible()
    expect(reminders()).not.toBeInTheDocument()
  })

  test('The year is finished on 1 January', () => {
    renderPage(view({ today: '2027-01-01', year: 2026, years: [2025, 2026] }))
    expect(reminders()).toBeVisible()
  })

  test("No reminders for others' figures", () => {
    const { unmount } = render(
      <YearSummaryPage
        view={view({ holder: MIKKO, people: [{ ...MIKKO, flats: 1 }] })}
        onYear={vi.fn()}
        onPerson={vi.fn()}
        onFlat={vi.fn()}
        bottomNav={null}
      />,
    )
    expect(reminders()).not.toBeInTheDocument()
    unmount()
    renderPage(view({ holder: { kind: 'whole' } }))
    expect(reminders()).not.toBeInTheDocument()
  })

  test('No reminders without flats in the summary', () => {
    renderPage(view({ year: 2023, flats: [] }))
    expect(reminders()).not.toBeInTheDocument()
  })

  test("The loan's purpose in English", () => {
    renderPage(view())
    expect(
      within(shown()).getByText(
        /income generation loan \(tulonhankkimislaina\)/,
      ),
    ).toBeVisible()
  })
})

describe('The year summary as a table on wide screens', () => {
  // jsdom has a narrow window, so the table is hidden there.
  const hidden = { hidden: true }
  const cells = (row: HTMLElement) =>
    within(row)
      .getAllByRole('cell', hidden)
      .map((cell) => cell.textContent)

  test('the rows, the result and the totals in address order', () => {
    renderPage(
      view({
        flats: [
          card(),
          card({
            propertyId: 'hallilantie',
            streetAddress: 'Hallilantie 12 B 8',
            income: 100000,
            costs: 10000,
            rows: { '2.1': 100000, '2.2': 0, '2.3': 10000, '2.4': 0, '2.5': 0 },
          }),
        ],
      }),
    )
    const [, first, second, total] = within(
      screen.getByLabelText('Flats in one table'),
    ).getAllByRole('row', hidden)
    expect(first).toHaveTextContent('Hallilantie 12 B 8')
    expect(second).toHaveTextContent('Kuusikuja 3 B 12')
    expect(cells(second)).toEqual([
      '€4,895.00',
      '€1,419.00',
      '€0.00',
      '€671.00',
      '€165.00',
      '€2,640.00',
    ])
    expect(cells(total)).toEqual([
      '€5,895.00',
      '€1,419.00',
      '€100.00',
      '€671.00',
      '€165.00',
      '€3,540.00',
    ])
  })
})
