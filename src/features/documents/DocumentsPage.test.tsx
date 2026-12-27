import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  useState,
  type ComponentProps,
  type ComponentType,
  type ReactNode,
} from 'react'
import { describe, expect, test, vi } from 'vitest'
import type { DocumentRow } from './document.repository.server'
import type { DocumentsView } from './documents.server'
import { DocumentsPage } from './DocumentsPage'

// jsdom's browser language is English, so the page is in English. Links need
// a router; the linked component with the resolved path is enough.
vi.mock('@tanstack/react-router', () => ({
  createLink:
    (Component: ComponentType<{ href: string; children?: ReactNode }>) =>
    ({
      to,
      params,
      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- the router's own, not for the anchor
      search,
      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- the router's own, not for the anchor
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

const property = {
  id: 'flat',
  streetAddress: 'Kuusikuja 3 B 12',
  postcode: '33100',
  city: 'Tampere',
  roomCount: 2 as const,
  floorArea: 485,
}

const document = (
  id: string,
  kind: DocumentRow['kind'],
  name: string,
  date: string,
  category: DocumentRow['category'] = null,
): DocumentRow => ({
  id,
  kind,
  category,
  name,
  date,
  contentType: 'application/pdf',
  size: 3_400_000,
})

const documents = [
  document('a', 'housing_company', 'Yhtiökokous 2026', '2026-05-15', 'minutes'),
  document(
    'b',
    'housing_company',
    'Tilinpäätös 2025',
    '2026-04-28',
    'financial_statement',
  ),
  document(
    'c',
    'housing_company',
    'Tilinpäätös 2024',
    '2025-04-30',
    'financial_statement',
  ),
]

/** The page with its group choice, which the route keeps in the address. */
function Harness(
  props: Omit<ComponentProps<typeof DocumentsPage>, 'onGroup' | 'onBack'>,
) {
  const [group, setGroup] = useState(props.group)
  return (
    <DocumentsPage
      {...props}
      onBack={vi.fn()}
      group={group}
      onGroup={setGroup}
    />
  )
}

function setup(
  over: Partial<DocumentsView> = {},
  props: Partial<ComponentProps<typeof DocumentsPage>> = {},
) {
  const view: DocumentsView = {
    role: 'owner',
    property,
    documents,
    ...over,
    recording: over.recording ?? false,
    canRecord: over.canRecord ?? (over.role ?? 'owner') === 'owner',
  }
  render(<Harness view={view} {...props} />)
  return userEvent.setup()
}

describe('The documents page', () => {
  test('Documents are grouped by kind, newest first', () => {
    setup()
    const headings = screen
      .getAllByRole('heading', { level: 2 })
      .map((heading) => heading.textContent)
    expect(headings).toEqual(['Minutes', 'Financial statements'])
    const statements = screen.getByRole('region', {
      name: 'Financial statements',
    })
    expect(
      within(statements)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual([
      expect.stringContaining('Tilinpäätös 2025'),
      expect.stringContaining('Tilinpäätös 2024'),
    ])
    expect(statements).toHaveTextContent('Financial statement · 28/04/2026')
  })

  test('Charge invoices under their heading', () => {
    setup({
      documents: [
        document(
          'v',
          'housing_company',
          'Vastikkeet 2026',
          '2026-06-20',
          'charges',
        ),
      ],
    })

    const invoices = screen.getByRole('region', {
      name: 'Charge notices and invoices',
    })
    expect(
      within(invoices).getByRole('link', { name: /Vastikkeet 2026/ }),
    ).toHaveTextContent('Charge notice or invoice · 20/06/2026')
  })

  test('A paper without a category', () => {
    setup({
      documents: [
        document('k', 'housing_company', 'Kokouskutsu 2026', '2026-03-02'),
      ],
    })

    const papers = screen.getByRole('region', {
      name: 'Housing company papers',
    })
    expect(
      within(papers).getByRole('link', { name: /Kokouskutsu 2026/ }),
    ).toHaveTextContent('Housing company paper · 02/03/2026')
  })

  test('The groups follow the order of the categories', () => {
    setup({
      documents: [
        document('o', 'other', 'Valokuvat', '2026-01-01'),
        document('p', 'housing_company', 'Kutsu', '2026-01-02'),
        document('n', 'housing_company', 'Tiedote', '2026-01-03', 'notice'),
        document('l', 'lease', 'Sopimus', '2026-01-04'),
        document('c', 'housing_company', 'Vastikkeet', '2026-01-05', 'charges'),
      ],
    })

    expect(
      screen
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual([
      'Leases',
      'Charge notices and invoices',
      'Notices',
      'Housing company papers',
      'Other',
    ])
  })

  test('A document named as its kind', () => {
    setup({
      documents: [
        document('l1', 'lease', 'Lease', '2025-03-01'),
        document('l2', 'lease', 'Lease Aino Koski', '2025-02-20'),
      ],
    })
    const rows = screen.getAllByRole('listitem')
    expect(rows[0]).toHaveTextContent(/^Lease(?!.*·.*·)/)
    expect(rows[0]).not.toHaveTextContent('Lease · ')
    expect(rows[1]).toHaveTextContent('Lease Aino KoskiLease · ')
  })

  test('Filtering by kind', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Minutes' }))
    expect(screen.getByText('Yhtiökokous 2026')).toBeInTheDocument()
    expect(screen.queryByText('Tilinpäätös 2025')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'All' }))
    expect(screen.getByText('Tilinpäätös 2025')).toBeInTheDocument()
  })

  test('A flat without documents', () => {
    setup({ documents: [] })
    expect(screen.getByText('No documents yet')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Add document/ }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Show by kind' })).toBeNull()
  })

  test('A member sees the documents but can’t add', () => {
    setup({ role: 'member' })
    expect(screen.getByText('Tilinpäätös 2025')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Add document/ })).toBeNull()
    expect(screen.queryByText(/Storage used/)).toBeNull()
    expect(
      screen.getByText(
        "You can't record anything for this flat. An owner can give you recording rights.",
      ),
    ).toBeInTheDocument()
  })

  test("An owner of a read-only flat can't add", () => {
    setup({ canRecord: false })

    expect(screen.getByText('Tilinpäätös 2025')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Add document/ })).toBeNull()
    expect(
      screen.getByText(
        "The flat is read-only, so you can't add to or change its data.",
      ),
    ).toBeInTheDocument()
  })
})

describe('A document beside the documents on wide screens', () => {
  // jsdom applies no media queries, so the list is hidden here.
  test('the open document is marked in the list, which a phone leaves out', () => {
    setup(
      {},
      {
        selected: {
          id: 'b',
          details: <h1 id="details-title">Tilinpäätös 2025</h1>,
        },
      },
    )
    expect(
      screen.getByRole('region', { name: 'Tilinpäätös 2025' }),
    ).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Documents' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Add document' })).toBeNull()
    expect(
      screen
        .getAllByRole('link', { hidden: true })
        .filter((link) => link.getAttribute('aria-current') === 'true')
        .map((link) => link.textContent),
    ).toEqual([expect.stringContaining('Tilinpäätös 2025')])
  })

  test('a group without documents shows them all', () => {
    setup({}, { group: 'lease' })
    expect(screen.getAllByRole('region')).toHaveLength(2)
  })
})
