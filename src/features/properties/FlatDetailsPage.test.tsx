import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, test, vi } from 'vitest'
import type { FlatDetails } from './details.server'
import type { TenancyWithPeriods } from './property-data.server'
import { FlatDetailsPage } from './FlatDetailsPage'
import { restoreProperty } from './functions'

// The tests' language is English. Links render as plain anchors; the
// router isn't under test here.
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
  useRouter: () => ({ navigate: vi.fn(), invalidate: vi.fn() }),
  createLink:
    () =>
    ({
      children,
      to,
      search,
    }: {
      children: ReactNode
      to: string
      search?: { year?: number }
    }) => (
      <a href={search?.year ? `${to}?year=${String(search.year)}` : to}>
        {children}
      </a>
    ),
}))
vi.mock('#/features/rent-payments/functions', () => ({}))
vi.mock('#/features/plus/functions', () => ({ chooseActiveFlat: vi.fn() }))
vi.mock('./functions', () => ({
  restoreProperty: vi.fn(() => Promise.resolve({ ok: true })),
  archiveProperty: vi.fn(() => Promise.resolve({ ok: true })),
  getPropertyDeletion: vi.fn(() => new Promise(() => undefined)),
  deleteProperty: vi.fn(),
}))

const aino: TenancyWithPeriods = {
  id: 't1',
  propertyId: 'flat',
  tenantName: 'Aino Koski',
  tenantPhone: null,
  tenantEmail: null,
  tenants: [{ firstName: 'Aino', lastName: 'Koski', phone: null, email: null }],
  contractType: 'open_ended',
  contractMade: '2025-02-12',
  validFrom: '2025-03-01',
  validTo: null,
  termEnd: null,
  dueDay: 5,
  noticeGivenBy: null,
  noticeDate: null,
  rent: [{ validFrom: '2025-03-01', validTo: null, value: 89000 }],
  rentExceptions: [],
  occupants: [],
  fees: [],
}

const details = (over: Partial<FlatDetails> = {}): FlatDetails => ({
  role: 'owner',
  archivedOn: null,
  property: {
    id: 'flat',
    streetAddress: 'Kuusikuja 3 B 12',
    postcode: '33100',
    city: 'Tampere',
    roomCount: 2,
    floorArea: 485,
  },
  owners: [{ name: 'Annika', share: 10000, isYou: true }],
  today: '2026-11-22',
  tenancies: [aino],
  usageCharges: [],
  amounts: { maintenance_charge: [] },
  financingCharges: [],
  treatments: [],
  exceptions: {},
  capitalised: 0,
  documents: { latest: [], count: 0 },
  building: { contacts: [], notes: null },
  changes: { covered: true, latest: [] },
  // Every month to September paid; October and November not.
  payments: Array.from({ length: 19 }, (_, i) => {
    const month = new Date(Date.UTC(2025, 2 + i, 1)).toISOString().slice(0, 7)
    return {
      id: `p${String(i)}`,
      tenancyId: 't1',
      month,
      amount: 89000,
      paidOn: `${month}-03`,
      depositReturnId: null,
      recordedBy: 'Annika',
    }
  }),
  latestEntries: [],
  ...over,
  plan:
    over.plan ??
    (over.role === 'member'
      ? { standing: 'member', canRecord: false, choices: [] }
      : { standing: 'active', canRecord: true, choices: [] }),
})

const feesFixture = {
  t1: [
    {
      id: 'water',
      kind: 'water' as const,
      basis: 'per_occupant' as const,
      description: null,
      amounts: [{ validFrom: '2025-03-01', validTo: null, value: 2200 }],
    },
    {
      id: 'parking',
      kind: 'parking' as const,
      basis: 'fixed' as const,
      description: null,
      amounts: [{ validFrom: '2025-03-01', validTo: null, value: 1500 }],
    },
  ],
}
const twoOccupants = {
  t1: [{ validFrom: '2025-03-01', validTo: null, value: 2 }],
}

const renderPage = (view: FlatDetails) =>
  render(<FlatDetailsPage view={view} onChanged={() => Promise.resolve()} />)

// jsdom's window is 1024 px wide, where the menu's items are a panel beside
// the page and CSS hides the menu button; the menu tests open it anyway.
const menuButton = () => screen.getByLabelText('More actions')

describe('The flat details page', () => {
  test('The usage charges apart from the charges', () => {
    renderPage(
      details({
        today: '2026-11-24',
        tenancies: [{ ...aino, occupants: twoOccupants.t1 }],
        amounts: {
          maintenance_charge: [
            { validFrom: '2025-03-01', validTo: null, value: 21400 },
          ],
        },
        usageCharges: [
          {
            id: 'water',
            kind: 'water',
            basis: 'per_occupant',
            description: null,
            exceptions: [],
            periods: [{ validFrom: '2026-01-01', validTo: null, value: 2200 }],
          },
          {
            id: 'parking',
            kind: 'parking',
            basis: 'fixed',
            description: null,
            exceptions: [],
            periods: [{ validFrom: '2026-02-01', validTo: null, value: 1500 }],
          },
        ],
      }),
    )
    const charges = screen.getByRole('region', { name: 'Charges' })
    expect(charges).not.toHaveTextContent('Water charge')
    const usage = screen.getByRole('region', { name: 'Usage charges' })
    expect(usage).toHaveTextContent(
      'Water charge€22.00/occupant · 2 occupants€44.00/month',
    )
    expect(usage).toHaveTextContent('Parking space€15.00/month')
    expect(
      within(usage).getByRole('link', { name: /Usage charges by month/ }),
    ).toHaveAttribute('href', expect.stringContaining('/usage-charges/months'))
  })

  test('A one-off usage charge this month on the flat details page', () => {
    renderPage(
      details({
        today: '2026-11-24',
        tenancies: [{ ...aino, occupants: twoOccupants.t1 }],
        usageCharges: [
          {
            id: 'water',
            kind: 'water',
            basis: 'per_occupant',
            description: null,
            exceptions: [
              { id: 'e', month: '2026-11', amount: 1000, note: null },
            ],
            periods: [{ validFrom: '2026-01-01', validTo: null, value: 2200 }],
          },
        ],
      }),
    )
    const usage = screen.getByRole('region', { name: 'Usage charges' })
    expect(usage).toHaveTextContent('Water charge')
    expect(usage).toHaveTextContent('One-off month, usually €44.00')
    expect(usage).toHaveTextContent('€10.00/month')
    expect(usage).not.toHaveTextContent('/occupant')
  })

  test('The flat details page opens the income and costs page', () => {
    renderPage(details())
    const latest = screen.getByRole('region', { name: 'Latest entries' })
    expect(
      within(latest).getByRole('link', { name: 'Income and costs' }),
    ).toHaveAttribute('href', '/properties/$propertyId/ledger')
  })

  test('A flat without usage charges on the details page', () => {
    renderPage(details())
    const usage = screen.getByRole('region', { name: 'Usage charges' })
    expect(usage).toHaveTextContent('The flat has no usage charges.')
    expect(
      within(usage).queryByRole('link', { name: /Usage charges by month/ }),
    ).toBeNull()
    expect(within(usage).getByRole('link', { name: 'Change' })).toHaveAttribute(
      'href',
      expect.stringContaining('/usage-charges'),
    )
  })

  test('An ended usage charge keeps the months link', () => {
    renderPage(
      details({
        today: '2026-11-24',
        usageCharges: [
          {
            id: 'parking',
            kind: 'parking',
            basis: 'fixed',
            description: null,
            exceptions: [],
            periods: [
              { validFrom: '2025-02-01', validTo: '2025-12-31', value: 1500 },
              { validFrom: '2026-01-01', validTo: '2026-01-31', value: 0 },
            ],
          },
        ],
      }),
    )
    const usage = screen.getByRole('region', { name: 'Usage charges' })
    expect(
      within(usage).getByRole('link', { name: /Usage charges by month/ }),
    ).toHaveAttribute('href', expect.stringContaining('/usage-charges/months'))
  })

  test('The rent card includes the tenant fees', () => {
    renderPage(
      details({
        today: '2026-11-24',
        tenancies: [
          { ...aino, fees: feesFixture.t1, occupants: twoOccupants.t1 },
        ],
      }),
    )
    const card = screen.getByRole('region', { name: 'November rent' })
    expect(card).toHaveTextContent('€949.00')
    expect(
      within(card).queryByRole('list', {
        name: 'Breakdown of the rent and fees',
      }),
    ).toBeNull()
    const tenancy = screen.getByRole('link', { name: /Aino Koski/ })
    expect(tenancy).toHaveTextContent('€890.00/month')
    expect(tenancy).toHaveTextContent('+ fees €59.00')
    expect(tenancy).toHaveTextContent('2 occupants')
  })

  test('shows the flat, the late rent and the one month not fully paid', () => {
    renderPage(details())
    expect(
      screen.getByRole('heading', { name: 'Kuusikuja 3 B 12' }),
    ).toBeVisible()
    expect(screen.getByText('33100 Tampere')).toBeVisible()
    const card = screen.getByRole('region', { name: 'November rent' })
    expect(card).toHaveTextContent('€890.00')
    expect(card).toHaveTextContent('17 days late')
    expect(
      within(card).getByRole('button', { name: 'Mark as paid' }),
    ).toBeVisible()
    expect(
      screen.getByText('Rent not recorded as fully paid: October 2026'),
    ).toBeVisible()
    expect(screen.getByText('No entries yet.')).toBeVisible()
  })

  test('a member gets no record button', () => {
    renderPage(details({ role: 'member' }))
    const card = screen.getByRole('region', { name: 'November rent' })
    expect(
      within(card).queryByRole('button', { name: 'Mark as paid' }),
    ).toBeNull()
  })

  test('a vacant flat shows when the last tenancy ended', () => {
    renderPage(
      details({
        tenancies: [
          {
            ...aino,
            validTo: '2026-08-31',
            termEnd: '2026-08-31',
            contractType: 'fixed_term',
          },
        ],
        payments: [],
      }),
    )
    expect(screen.getByText('The flat is vacant')).toBeVisible()
    expect(screen.queryByRole('region', { name: 'November rent' })).toBeNull()
  })

  test('the charges show what is set, without the rent', () => {
    renderPage(
      details({
        amounts: {
          maintenance_charge: [
            { validFrom: '2027-01-01', validTo: null, value: 21400 },
          ],
        },
      }),
    )
    const amounts = screen.getByRole('region', { name: 'Charges' })
    expect(amounts).not.toHaveTextContent('€890.00')
    expect(within(amounts).getAllByText('Not set')).toHaveLength(2)
  })

  test('The tenancy card shows the rent and its upcoming change', () => {
    renderPage(
      details({
        tenancies: [
          {
            ...aino,
            rent: [
              { validFrom: '2026-03-01', validTo: '2027-02-28', value: 89000 },
              { validFrom: '2027-03-01', validTo: null, value: 92000 },
            ],
          },
        ],
      }),
    )
    const card = screen.getByRole('link', { name: /Aino Koski/ })
    expect(card).toHaveTextContent('€890.00/month')
    expect(card).toHaveTextContent('From 01/03/2027: €920.00')
  })

  test('Each financing charge in effect today', () => {
    const p = (validFrom: string, validTo: string | null, value: number) => ({
      validFrom,
      validTo,
      value,
    })
    renderPage(
      details({
        today: '2026-11-23',
        financingCharges: [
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
          {
            id: 'hissi',
            name: 'Hissiremontti',
            periods: [
              p('2025-03-01', '2025-12-31', 2400),
              p('2026-01-01', null, 0),
            ],
          },
        ],
        treatments: [
          { validFrom: '2025-03-01', validTo: null, value: 'capitalised' },
        ],
      }),
    )
    const amounts = screen.getByRole('region', { name: 'Charges' })
    expect(amounts).toHaveTextContent(
      'Financing chargePutkiremontti€86.00/month',
    )
    expect(amounts).toHaveTextContent('Financing chargeJulkisivu€42.00/month')
    expect(amounts).toHaveTextContent(
      'Treatment by the housing companyPlaced in reserve',
    )
    expect(amounts).not.toHaveTextContent('Hissiremontti')
  })
})

describe('The documents section', () => {
  const doc = (id: string, name: string) => ({
    id,
    kind: 'housing_company' as const,
    category: 'financial_statement' as const,
    name,
    date: '2026-04-28',
    contentType: 'application/pdf',
    size: 1000,
  })

  test('The latest documents', () => {
    renderPage(
      details({
        documents: {
          latest: [doc('a', 'Yhtiökokous 2026'), doc('b', 'Tilinpäätös 2025')],
          count: 4,
        },
      }),
    )
    const section = screen.getByRole('region', { name: 'Documents' })
    expect(within(section).getByText('Yhtiökokous 2026')).toBeInTheDocument()
    expect(within(section).getByText('Tilinpäätös 2025')).toBeInTheDocument()
    expect(
      within(section).getByRole('link', { name: 'All (4)' }),
    ).toHaveAttribute('href', '/properties/$propertyId/documents')
    expect(
      within(section).getByRole('link', { name: 'Add document' }),
    ).toBeInTheDocument()
  })

  test('A flat without documents on the details page', () => {
    renderPage(details())
    const section = screen.getByRole('region', { name: 'Documents' })
    expect(within(section).getByText('No documents yet.')).toBeInTheDocument()
    expect(
      within(section).getByRole('link', { name: 'Add document' }),
    ).toBeInTheDocument()
  })

  test('a member gets no Add document', () => {
    renderPage(details({ role: 'member' }))
    const section = screen.getByRole('region', { name: 'Documents' })
    expect(
      within(section).queryByRole('link', { name: 'Add document' }),
    ).toBeNull()
  })
})

describe('Months not fully paid', () => {
  test("An earlier tenancy's month is warned about on the details page", () => {
    const pekka: TenancyWithPeriods = {
      ...aino,
      id: 't0',
      tenantName: 'Pekka Virtanen',
      validFrom: '2024-01-01',
      validTo: '2026-11-10',
      noticeGivenBy: 'tenant',
      noticeDate: '2026-10-10',
      rent: [{ validFrom: '2024-01-01', validTo: null, value: 89000 }],
    }
    const paid = (tenancyId: string, month: string) => ({
      id: `${tenancyId}-${month}`,
      tenancyId,
      month,
      amount: 89000,
      paidOn: `${month}-03`,
      depositReturnId: null,
      recordedBy: 'Annika',
    })
    renderPage(
      details({
        tenancies: [{ ...aino, validFrom: '2026-11-15' }, pekka],
        payments: [
          ...Array.from({ length: 10 }, (_, i) =>
            paid('t0', `2026-${String(i + 1).padStart(2, '0')}`),
          ),
          ...Array.from({ length: 12 }, (_, i) =>
            paid('t0', `2025-${String(i + 1).padStart(2, '0')}`),
          ),
        ],
      }),
    )
    expect(screen.getByRole('region', { name: 'November rent' })).toBeVisible()
    expect(
      screen.getByText('Rent not recorded as fully paid: November 2026'),
    ).toBeVisible()
  })

  test('The warning opens the year of the newest month', () => {
    renderPage(
      details({
        payments: details().payments.filter((p) => p.month !== '2025-12'),
        today: '2026-09-22',
      }),
    )
    expect(
      screen
        .getByText('Rent not recorded as fully paid: December 2025')
        .closest('a'),
    ).toHaveAttribute('href', '/properties/$propertyId/rent?year=2025')
  })
})

describe('Archiving on the flat details page', () => {
  const openMenu = () => {
    fireEvent.click(menuButton())
    return screen.getByRole('menu')
  }

  test('an archived flat shows the band and Restore to list in the menu', () => {
    renderPage(details({ archivedOn: '2026-11-25' }))

    const band = screen.getByRole('region', { name: 'Archived 25/11/2026' })
    expect(
      within(band).getByRole('button', { name: 'Restore to your list' }),
    ).toBeVisible()
    const menu = openMenu()
    expect(
      within(menu).getByRole('menuitem', { name: 'Restore to your list' }),
    ).toBeVisible()
    expect(
      within(menu).queryByRole('menuitem', { name: 'Archive flat' }),
    ).toBeNull()
  })

  test('a failed restore is shown in the band', async () => {
    vi.mocked(restoreProperty).mockRejectedValueOnce(new Error('boom'))
    renderPage(details({ archivedOn: '2026-11-25' }))
    const band = screen.getByRole('region', { name: 'Archived 25/11/2026' })

    fireEvent.click(
      within(band).getByRole('button', { name: 'Restore to your list' }),
    )

    expect(await within(band).findByRole('alert')).toHaveTextContent(
      'Something went wrong',
    )
  })

  test('a flat not archived has no band and Archive flat in the menu', () => {
    renderPage(details())

    expect(screen.queryByText(/^Archived /)).toBeNull()
    const menu = openMenu()
    expect(
      within(menu).getByRole('menuitem', { name: 'Archive flat' }),
    ).toBeVisible()
  })

  test('Archive flat asks for a confirmation naming the flat', () => {
    renderPage(details())

    fireEvent.click(
      within(openMenu()).getByRole('menuitem', { name: 'Archive flat' }),
    )

    const dialog = screen.getByRole('dialog', { name: 'Archive the flat?' })
    expect(dialog).toHaveTextContent('Kuusikuja 3 B 12 will only be hidden')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  })
})

describe('Deleting on the flat details page', () => {
  test('an owner has Delete flat at the end of the menu, a member not', () => {
    const { unmount } = renderPage(details())
    fireEvent.click(menuButton())
    const items = within(screen.getByRole('menu')).getAllByRole('menuitem')
    expect(items.at(-1)).toHaveTextContent('Delete flat')
    unmount()

    renderPage(details({ role: 'member' }))
    fireEvent.click(menuButton())
    expect(
      within(screen.getByRole('menu')).queryByRole('menuitem', {
        name: 'Delete flat',
      }),
    ).toBeNull()
    expect(
      within(screen.getByRole('menu')).getByRole('menuitem', {
        name: 'Archive flat',
      }),
    ).toBeVisible()
  })

  test('Delete flat opens the dialog, which loads what is removed', () => {
    renderPage(details())
    fireEvent.click(menuButton())
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete flat' }))

    expect(
      screen.getByRole('progressbar', { name: "Loading the flat's data" }),
    ).toBeInTheDocument()
  })
})

describe('The actions panel on the flat details page', () => {
  const group = (name: string) => screen.getByRole('region', { name })

  test('shows the pages and the actions in two groups', () => {
    renderPage(details())

    expect(
      within(group('Flat pages'))
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual([
      'Charges',
      'Rent payments',
      'Entries',
      'Documents',
      'Ownership and sharing',
    ])
    const actions = group('Actions')
    expect(
      within(actions)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Edit flat', 'End tenancy', 'Add tenant'])
    expect(
      within(actions)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Archive flat', 'Delete flat'])
  })

  test("a member's panel has no owner actions", () => {
    renderPage(details({ role: 'member' }))

    const actions = group('Actions')
    expect(
      within(actions)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Edit flat'])
    expect(
      within(actions)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Archive flat'])
  })

  test('Archive flat in the panel opens the archive dialog', () => {
    renderPage(details())

    fireEvent.click(
      within(group('Actions')).getByRole('button', { name: 'Archive flat' }),
    )

    expect(
      screen.getByRole('dialog', { name: 'Archive the flat?' }),
    ).toHaveTextContent('Kuusikuja 3 B 12')
  })
})

describe('Restoring from the actions panel', () => {
  test('a second click while a restore is saving sends nothing', () => {
    vi.mocked(restoreProperty).mockClear()
    vi.mocked(restoreProperty).mockReturnValueOnce(new Promise(() => undefined))
    renderPage(details({ archivedOn: '2026-11-25' }))
    const actions = screen.getByRole('region', { name: 'Actions' })
    const restore = within(actions).getByRole('button', {
      name: 'Restore to your list',
    })

    fireEvent.click(restore)
    fireEvent.click(restore)

    expect(restoreProperty).toHaveBeenCalledTimes(1)
    expect(restore).toHaveAttribute('aria-disabled', 'true')
  })
})

describe('The latest changes on the flat details page', () => {
  test('a covered flat shows the changes section below the documents', () => {
    renderPage(
      details({
        changes: {
          covered: true,
          latest: [
            {
              id: 'c1',
              kind: 'document.added',
              createdAt: new Date(Date.UTC(2027, 0, 15, 12, 30)),
              own: true,
              actorName: 'Annika',
              details: null,
              subjectId: 'd1',
              paymentTenancyId: null,
            },
          ],
        },
      }),
    )

    const documents = screen.getByRole('region', { name: 'Documents' })
    const changes = screen.getByRole('region', { name: 'Latest changes' })
    expect(
      documents.compareDocumentPosition(changes) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(changes).toHaveTextContent('Document added')
    expect(changes).toHaveTextContent('You')
  })

  test("a flat Plus doesn't cover shows the Plus card and no changes", () => {
    renderPage(details({ changes: { covered: false, latest: [] } }))

    expect(screen.queryByRole('region', { name: 'Latest changes' })).toBeNull()
    expect(
      screen.getByRole('region', { name: 'Change history' }),
    ).toHaveTextContent('comes with Kotivalo Plus')
  })
})

describe("A prompt to add a flat's charges", () => {
  const maintenance = [{ validFrom: '2027-01-01', validTo: null, value: 21400 }]

  test('A new flat prompts for its charges', () => {
    renderPage(details())
    const charges = screen.getByRole('region', { name: 'Charges' })
    expect(
      within(charges).getByRole('link', { name: 'Add the charges' }),
    ).toHaveAttribute('href', '/properties/$propertyId/amounts')
    expect(within(charges).queryByText('Not set')).not.toBeInTheDocument()
    expect(screen.queryByText('Charges by month')).not.toBeInTheDocument()
    expect(
      within(charges).queryByRole('link', { name: 'Change' }),
    ).not.toBeInTheDocument()
  })

  test('A charge set ends the prompt', () => {
    renderPage(
      details({
        today: '2026-12-22',
        amounts: { maintenance_charge: maintenance },
      }),
    )
    const charges = screen.getByRole('region', { name: 'Charges' })
    expect(within(charges).getAllByText('Not set')).toHaveLength(2)
    expect(
      screen.queryByRole('link', { name: 'Add the charges' }),
    ).not.toBeInTheDocument()
  })

  test('A member without recording rights sees no prompt', () => {
    renderPage(details({ role: 'member' }))
    const charges = screen.getByRole('region', { name: 'Charges' })
    expect(within(charges).getAllByText('Not set')).toHaveLength(2)
    expect(
      screen.queryByRole('link', { name: 'Add the charges' }),
    ).not.toBeInTheDocument()
  })

  test('A read-only flat shows no prompt', () => {
    renderPage(
      details({
        plan: { standing: 'readOnly', canRecord: false, choices: [] },
      }),
    )
    expect(
      screen.queryByRole('link', { name: 'Add the charges' }),
    ).not.toBeInTheDocument()
  })

  test('A usage charge alone keeps the prompt', () => {
    renderPage(
      details({
        usageCharges: [
          {
            id: 'water',
            kind: 'water',
            basis: 'per_occupant',
            description: null,
            exceptions: [],
            periods: [{ validFrom: '2026-01-01', validTo: null, value: 2200 }],
          },
        ],
      }),
    )
    expect(screen.getByRole('link', { name: 'Add the charges' })).toBeVisible()
    expect(screen.getByText('Water charge')).toBeVisible()
  })
})
