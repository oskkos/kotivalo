import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'
import type {
  MonthException,
  Period,
} from '#/features/recurring-amounts/periods'
import type { FeeOfTenancy } from './fees'
import type { Tenancy } from './tenancy.repository.server'
import { TenancyPage, type TenancyPageView } from './TenancyPage'
import { tenantNamed } from '#/test/tenants'

// The tests' language is English, so the page is in English.

const aino: Tenancy = {
  id: 't1',
  propertyId: 'flat',
  tenantName: 'Aino Koski',
  tenantPhone: '040 123 4567',
  tenantEmail: 'aino@example.com',
  tenants: [
    {
      firstName: 'Aino',
      lastName: 'Koski',
      phone: '040 123 4567',
      email: 'aino@example.com',
    },
  ],
  contractType: 'open_ended',
  contractMade: '2025-02-12',
  validFrom: '2025-03-01',
  validTo: null,
  termEnd: null,
  dueDay: 5,
  noticeGivenBy: null,
  noticeDate: null,
}

const mikko: Tenancy = {
  ...aino,
  id: 't0',
  tenantName: 'Mikko Lehtinen',
  tenantPhone: null,
  tenantEmail: null,
  tenants: [
    { firstName: 'Mikko', lastName: 'Lehtinen', phone: null, email: null },
  ],
  contractType: 'fixed_term',
  contractMade: '2023-05-20',
  validFrom: '2023-06-01',
  validTo: '2025-02-28',
  termEnd: '2025-02-28',
}

type ByTenancy<T> = Partial<Record<string, readonly T[]>>

/** The page's view as the tests write it: the periods by tenancy id. */
type TestView = Omit<TenancyPageView, 'tenancies'> & {
  tenancies: readonly Tenancy[]
  rents?: ByTenancy<Period<number>>
  rentExceptions?: ByTenancy<MonthException>
  occupants?: ByTenancy<Period<number>>
  fees?: ByTenancy<FeeOfTenancy>
}

/** Each tenancy with its periods out of the maps. */
function pageView(view: TestView): TenancyPageView {
  const { rents, rentExceptions, occupants, fees, ...rest } = view
  return {
    ...rest,
    tenancies: view.tenancies.map((t) => ({
      ...t,
      rent: rents?.[t.id] ?? [],
      rentExceptions: rentExceptions?.[t.id] ?? [],
      occupants: occupants?.[t.id] ?? [],
      fees: fees?.[t.id] ?? [],
    })),
  }
}

const onUndoRent = vi.fn()
const onChangeOccupants = vi.fn()
const onUndoOccupants = vi.fn()

function setup(view: Partial<TestView>) {
  render(
    <TenancyPage
      view={pageView({
        role: 'owner',
        recording: false,
        canRecord: true,
        today: '2026-11-22',
        tenancies: [aino],
        rentExceptions: {},
        rents: {
          [aino.id]: [{ validFrom: '2025-03-01', validTo: null, value: 89000 }],
        },
        occupants: {
          [aino.id]: [{ validFrom: '2025-03-01', validTo: null, value: 1 }],
        },
        fees: {},
        ...view,
      })}
      address="Kuusikuja 3 B 12"
      onBack={vi.fn()}
      addAction={<button type="button">Add tenant</button>}
      currentActions={() => <button type="button">End tenancy</button>}
      rentChange={() => <a href="/rent">Change</a>}
      exceptionAdd={() => <a href="/one-off">One-off month</a>}
      exceptionLink={(_tenancy, exception, row) => (
        <a href={`/one-off?month=${exception.month}`}>{row}</a>
      )}
      onUndoRent={onUndoRent}
      onChangeOccupants={onChangeOccupants}
      onUndoOccupants={onUndoOccupants}
    />,
  )
}

describe('tenancy page', () => {
  test('the current tenant with contact links and details', () => {
    setup({ tenancies: [aino, mikko] })
    expect(screen.getByRole('heading', { name: 'Aino Koski' })).toBeVisible()
    expect(screen.getByText('Active')).toBeVisible()
    expect(
      screen.getByRole('link', { name: 'Call: Aino Koski, 040 123 4567' }),
    ).toHaveAttribute('href', 'tel:0401234567')
    expect(
      screen.getByRole('link', {
        name: 'Send an email: Aino Koski, aino@example.com',
      }),
    ).toHaveAttribute('href', 'mailto:aino@example.com')
    expect(screen.getByText('Open-ended')).toBeVisible()
    expect(screen.getByText('12/02/2025')).toBeVisible()
    expect(screen.getByText('€890.00 a month')).toBeVisible()
    expect(screen.getByText('day 5 of the month')).toBeVisible()
    expect(
      screen.getByRole('heading', { name: 'Other tenancies' }),
    ).toBeVisible()
    expect(screen.getByText('Mikko Lehtinen')).toBeVisible()
    // jsdom applies no media queries: the copy at the top is a wide window's.
    expect(screen.getByRole('button', { name: 'End tenancy' })).toBeVisible()
    expect(
      screen.getAllByRole('button', { name: 'End tenancy', hidden: true }),
    ).toHaveLength(2)
  })

  test('notice given shows the last rent day and the ending', () => {
    setup({
      tenancies: [
        {
          ...aino,
          validTo: '2026-12-31',
          noticeGivenBy: 'tenant',
          noticeDate: '2026-11-22',
        },
      ],
    })
    expect(screen.getByText('Notice given · ends 31/12/2026')).toBeVisible()
    expect(screen.getByText('31/12/2026')).toBeVisible()
    expect(screen.getByText("Tenant's notice, 22/11/2026")).toBeVisible()
  })

  test('a vacant flat with history says when the last tenancy ended', () => {
    setup({ tenancies: [mikko] })
    expect(
      screen.getByRole('heading', { name: 'The flat is vacant' }),
    ).toBeVisible()
    expect(
      screen.getByText(/The previous tenancy ended on 28\/02\/2025\./),
    ).toBeVisible()
    expect(screen.getByText('Add tenant')).toBeVisible()
    expect(screen.getByText('Mikko Lehtinen')).toBeVisible()
  })

  test('a vacant flat without history', () => {
    setup({ tenancies: [] })
    expect(screen.getByText(/The flat has no tenant yet\./)).toBeVisible()
    expect(
      screen.queryByRole('heading', { name: 'Other tenancies' }),
    ).toBeNull()
  })

  test('a member sees no actions', () => {
    setup({ role: 'member', canRecord: false })
    expect(screen.queryByText('End tenancy')).toBeNull()
    expect(
      screen.getByText(
        "You can't record anything for this flat. An owner can give you recording rights.",
      ),
    ).toBeVisible()
  })

  test('a tenancy without phone or email has no contact links', () => {
    setup({
      tenancies: [
        {
          ...aino,
          tenants: [{ ...aino.tenants[0], phone: null, email: null }],
        },
      ],
    })
    const tenant = screen.getByRole('region', { name: 'Aino Koski' })
    expect(within(tenant).queryByRole('link')).toBeNull()
  })

  test('a fixed term to come shows when it starts and ends', () => {
    setup({
      tenancies: [
        {
          ...mikko,
          validFrom: '2027-01-01',
          validTo: '2027-12-31',
          termEnd: '2027-12-31',
        },
      ],
      rents: {},
    })
    expect(screen.getByText('Starts 01/01/2027')).toBeVisible()
    expect(screen.getByText('31/12/2027')).toBeVisible()
    expect(screen.getByText('Not set')).toBeVisible()
  })
})

describe('The tenancy page', () => {
  const rents = [
    { validFrom: '2025-03-01', validTo: '2026-02-28', value: 85000 },
    { validFrom: '2026-03-01', validTo: null, value: 89000 },
  ]

  test('The rent card with its changes', async () => {
    setup({ rents: { [aino.id]: rents } })
    const card = screen.getByRole('region', { name: 'Rent' })
    expect(card).toHaveTextContent('€890.00 a month')
    expect(card).toHaveTextContent('From 01/03/2026')
    const changes = within(card).getByRole('list', { name: 'Rent changes' })
    expect(
      within(changes)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['From 01/03/2026€890.00', 'From 01/03/2025€850.00'])
    expect(within(card).getByRole('link', { name: 'Change' })).toBeVisible()
    await userEvent.click(
      within(card).getByRole('button', { name: 'Undo the latest change' }),
    )
    expect(onUndoRent).toHaveBeenCalled()
  })

  test('The rent card with one rent', () => {
    setup({
      rents: {
        [aino.id]: [{ validFrom: '2025-03-01', validTo: null, value: 89000 }],
      },
    })
    const card = screen.getByRole('region', { name: 'Rent' })
    expect(card).toHaveTextContent('€890.00 a month')
    expect(card).toHaveTextContent('From 01/03/2025')
    expect(
      within(card).queryByRole('list', { name: 'Rent changes' }),
    ).toBeNull()
    expect(within(card).getByRole('link', { name: 'Change' })).toBeVisible()
    expect(
      within(card).queryByRole('button', { name: 'Undo the latest change' }),
    ).toBeNull()
  })

  test('an upcoming change shows below the rent', () => {
    setup({
      rents: {
        [aino.id]: [
          { validFrom: '2025-03-01', validTo: '2027-02-28', value: 89000 },
          { validFrom: '2027-03-01', validTo: null, value: 92000 },
        ],
      },
    })
    expect(screen.getByText('From 01/03/2027: €920.00/month')).toBeVisible()
  })

  test('the first rent alone offers no undo', () => {
    setup({})
    expect(
      screen.queryByRole('button', { name: 'Undo the latest change' }),
    ).toBeNull()
  })

  test('Other tenancies show their latest rent', () => {
    setup({
      tenancies: [aino, mikko],
      rents: {
        [mikko.id]: [{ validFrom: '2023-06-01', validTo: null, value: 82000 }],
      },
    })
    const others = screen.getByRole('region', { name: 'Other tenancies' })
    expect(others).toHaveTextContent('€820.00/month')
  })

  test('Each tenant has their own contact links', () => {
    const couple: Tenancy = {
      ...aino,
      tenants: [
        {
          firstName: 'Aino',
          lastName: 'Koski',
          phone: '040 123 4567',
          email: null,
        },
        {
          firstName: 'Mikko',
          lastName: 'Lehtinen',
          phone: '050 765 4321',
          email: 'mikko@example.com',
        },
      ],
    }
    setup({ tenancies: [couple] })
    expect(
      screen.getByRole('link', { name: 'Call: Aino Koski, 040 123 4567' }),
    ).toHaveAttribute('href', 'tel:0401234567')
    expect(
      screen.getByRole('link', { name: 'Call: Mikko Lehtinen, 050 765 4321' }),
    ).toHaveAttribute('href', 'tel:0507654321')
    expect(
      screen.getByRole('link', {
        name: 'Send an email: Mikko Lehtinen, mikko@example.com',
      }),
    ).toHaveAttribute('href', 'mailto:mikko@example.com')
    expect(
      screen.getAllByRole('link', { name: /^Send an email/ }),
    ).toHaveLength(1)
  })

  test('The rent card with a one-off month', () => {
    setup({
      today: '2026-12-03',
      rents: { [aino.id]: [rents[1]] },
      rentExceptions: {
        [aino.id]: [
          { id: 'e1', month: '2026-12', amount: 60000, note: 'Remontti' },
        ],
      },
    })
    const card = screen.getByRole('region', { name: 'Rent' })
    expect(card).toHaveTextContent('€890.00 a month')
    expect(card).toHaveTextContent("This month's rent €600.00")
    expect(card).toHaveTextContent('Remontti')
    const oneOffs = within(card).getByRole('list', { name: 'One-off months' })
    const row = within(oneOffs).getByRole('listitem')
    expect(row).toHaveTextContent('December 2026')
    expect(row).toHaveTextContent('€600.00')
    expect(row).toHaveTextContent('usually €890.00')
    // An owner opens it.
    expect(within(row).getByRole('link')).toHaveAttribute(
      'href',
      '/one-off?month=2026-12',
    )
    // The fees card's total has the one-off rent.
    expect(screen.getByRole('region', { name: /fees/i })).toHaveTextContent(
      '€600.00',
    )
  })

  test('Adding a one-off month from the rent card', () => {
    setup({})
    const card = screen.getByRole('region', { name: 'Rent' })
    expect(
      within(card).getByRole('link', { name: 'One-off month' }),
    ).toBeVisible()
  })

  test('a member sees the one-off months without a way to open or add them', () => {
    setup({
      role: 'member',
      recording: false,
      canRecord: false,
      rentExceptions: {
        [aino.id]: [{ id: 'e1', month: '2026-12', amount: 60000, note: null }],
      },
    })
    const card = screen.getByRole('region', { name: 'Rent' })
    expect(card).toHaveTextContent('December 2026')
    expect(within(card).queryByRole('link')).toBeNull()
  })

  test('a member sees the rent card without the change and undo', () => {
    setup({ role: 'member', canRecord: false, rents: { [aino.id]: rents } })
    const card = screen.getByRole('region', { name: 'Rent' })
    expect(card).toHaveTextContent('€890.00 a month')
    expect(within(card).queryByRole('link')).toBeNull()
    expect(within(card).queryByRole('button')).toBeNull()
  })

  test("A coming tenancy's contract not made is shown in the list", () => {
    setup({
      today: '2026-12-29',
      tenancies: [
        {
          ...aino,
          id: 't2',
          tenantName: 'Sara Niemi',
          contractMade: null,
          validFrom: '2027-02-01',
        },
        {
          ...aino,
          validTo: '2027-01-31',
          noticeGivenBy: 'tenant',
          noticeDate: '2026-12-20',
        },
      ],
    })
    expect(screen.getByRole('heading', { name: 'Aino Koski' })).toBeVisible()
    // Once, and in the list: not on the current tenancy.
    expect(screen.getAllByText('Contract not made')).toHaveLength(1)
    expect(
      within(screen.getByRole('region', { name: 'Other tenancies' })).getByText(
        'Contract not made',
      ),
    ).toBeVisible()
  })
})

describe('the occupants on the tenancy page', () => {
  const two = [
    { validFrom: '2025-03-01', validTo: '2026-11-30', value: 1 },
    { validFrom: '2026-12-01', validTo: null, value: 2 },
  ]

  test("today's occupants with the upcoming change", () => {
    setup({ occupants: { [aino.id]: two } })
    const card = screen.getByRole('region', { name: 'Occupants' })
    expect(within(card).getByText('1')).toBeVisible()
    expect(within(card).getByText('From 01/12/2026: 2')).toBeVisible()
  })

  test('owners change and undo the occupants', async () => {
    const user = userEvent.setup()
    setup({ occupants: { [aino.id]: two } })
    await user.click(
      screen.getByRole('button', { name: 'Change the number of occupants' }),
    )
    expect(onChangeOccupants).toHaveBeenCalled()
    await user.click(
      screen.getByRole('button', { name: 'Undo the latest change' }),
    )
    expect(onUndoOccupants).toHaveBeenCalled()
  })

  test('the first period alone offers no undo', () => {
    setup({})
    expect(
      screen.queryByRole('button', { name: 'Undo the latest change' }),
    ).toBeNull()
  })

  test("a member sees the occupants but can't change them", () => {
    setup({ role: 'member', canRecord: false, occupants: { [aino.id]: two } })
    expect(screen.getByRole('region', { name: 'Occupants' })).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Change the number of occupants' }),
    ).toBeNull()
  })
})

describe('the fees on the tenancy page', () => {
  const occupants = [
    { validFrom: '2025-03-01', validTo: '2026-08-31', value: 1 },
    { validFrom: '2026-09-01', validTo: null, value: 2 },
  ]
  const water = {
    id: 'f1',
    kind: 'water' as const,
    basis: 'per_occupant' as const,
    description: null,
    amounts: [{ validFrom: '2025-03-01', validTo: null, value: 2200 }],
  }
  const parking = {
    id: 'f2',
    kind: 'parking' as const,
    basis: 'fixed' as const,
    description: null,
    amounts: [{ validFrom: '2026-02-01', validTo: null, value: 1500 }],
  }

  test("The occupants and the fees with the month's total", () => {
    setup({
      today: '2026-11-24',
      occupants: { [aino.id]: occupants },
      fees: { [aino.id]: [water, parking] },
    })
    const fees = screen.getByRole('region', { name: 'Fees on top of the rent' })
    expect(within(fees).getByText('Water charge')).toBeVisible()
    expect(within(fees).getByText('€22.00/occupant/month × 2')).toBeVisible()
    expect(within(fees).getByText('€44.00/month')).toBeVisible()
    expect(within(fees).getByText('Parking space')).toBeVisible()
    expect(within(fees).getByText('€15.00/month')).toBeVisible()
    expect(within(fees).getByText('€949.00')).toBeVisible()
    const card = screen.getByRole('region', { name: 'Occupants' })
    expect(within(card).getByText('2')).toBeVisible()
    expect(within(card).getByText('From 01/09/2026')).toBeVisible()
  })

  test('A tenancy without fees', () => {
    setup({ fees: {} })
    expect(
      screen.getByText('Nothing is paid on top of the rent.'),
    ).toBeVisible()
  })

  test('an upcoming change and an ended fee', () => {
    const ending = {
      ...parking,
      amounts: [
        { validFrom: '2026-02-01', validTo: '2026-12-31', value: 1500 },
        { validFrom: '2027-01-01', validTo: null, value: 0 },
      ],
    }
    setup({ today: '2026-11-24', fees: { [aino.id]: [ending] } })
    expect(screen.getByText('From 01/01/2027: €0.00/month')).toBeVisible()
    setup({ today: '2027-02-10', fees: { [aino.id]: [ending] } })
    expect(screen.getByText('Ended fees')).toBeVisible()
    expect(screen.getByText(/Ended 31\/12\/2026/)).toBeVisible()
  })

  test('owners get the add and change links, members none', () => {
    render(
      <TenancyPage
        view={pageView({
          role: 'owner',
          recording: false,
          canRecord: true,
          today: '2026-11-24',
          tenancies: [aino],
          rentExceptions: {},
          rents: {
            [aino.id]: [
              { validFrom: '2025-03-01', validTo: null, value: 89000 },
            ],
          },
          occupants: { [aino.id]: occupants },
          fees: { [aino.id]: [parking] },
        })}
        address="Kuusikuja 3 B 12"
        onBack={vi.fn()}
        feeAdd={() => <a href="/add">Add a fee</a>}
        feeChange={(_, fee) => <a href={`/fee/${fee.id}`}>Change fee</a>}
      />,
    )
    expect(screen.getByRole('link', { name: 'Add a fee' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Change fee' })).toBeVisible()
  })
})

describe('The deposit on the tenancy page', () => {
  test('The deposit card of the current tenancy', () => {
    setup({ tenancies: [{ ...aino, deposit: 178000 }] })
    const card = screen.getByRole('region', { name: 'Deposit' })
    expect(within(card).getByText('€1,780.00')).toBeVisible()
  })

  test('a tenancy without a deposit says so', () => {
    setup({})
    const card = screen.getByRole('region', { name: 'Deposit' })
    expect(within(card).getByText('No deposit.')).toBeVisible()
  })

  test('owners get the action, members do not', () => {
    render(
      <TenancyPage
        view={pageView({
          role: 'owner',
          recording: false,
          canRecord: true,
          today: '2026-11-22',
          tenancies: [aino],
          rentExceptions: {},
          rents: {},
          occupants: {},
          fees: {},
        })}
        address="Kuusikuja 3 B 12"
        onBack={vi.fn()}
        depositChange={() => <a href="/edit">Add</a>}
      />,
    )
    const card = screen.getByRole('region', { name: 'Deposit' })
    expect(within(card).getByRole('link', { name: 'Add' })).toBeVisible()
  })

  test("A member sees the deposit but can't change it", () => {
    render(
      <TenancyPage
        view={pageView({
          role: 'member',
          recording: false,
          canRecord: false,
          today: '2026-11-22',
          tenancies: [{ ...aino, deposit: 178000 }],
          rentExceptions: {},
          rents: {},
          occupants: {},
          fees: {},
        })}
        address="Kuusikuja 3 B 12"
        onBack={vi.fn()}
        depositChange={() => <a href="/edit">Change</a>}
      />,
    )
    const card = screen.getByRole('region', { name: 'Deposit' })
    expect(within(card).getByText('€1,780.00')).toBeVisible()
    expect(within(card).queryByRole('link')).toBeNull()
  })
  test("An ended tenancy's deposit status", () => {
    const ended: Tenancy = {
      ...aino,
      validTo: '2026-12-31',
      noticeGivenBy: 'tenant',
      noticeDate: '2026-11-22',
      deposit: 178000,
    }
    const mikko: Tenancy = {
      ...aino,
      id: 't2',
      tenantName: 'Mikko Lehtinen',
      tenants: [tenantNamed('Mikko Lehtinen')],
      validFrom: '2027-01-05',
    }
    render(
      <TenancyPage
        view={pageView({
          role: 'owner',
          recording: false,
          canRecord: true,
          today: '2027-01-10',
          tenancies: [mikko, ended],
          rentExceptions: {},
          rents: {},
          occupants: {},
          fees: {},
          depositReturns: {
            t1: { returnedOn: '2027-01-15', rentKept: 0, damageKept: 0 },
          },
        })}
        address="Kuusikuja 3 B 12"
        onBack={vi.fn()}
      />,
    )
    expect(
      screen.getByText('Deposit returned 15/01/2027: €1,780.00'),
    ).toBeVisible()
  })
})

describe('The lease on the tenancy page', () => {
  const lease = {
    id: 'd1',
    kind: 'lease' as const,
    category: null,
    name: 'Vuokrasopimus Aino K.',
    date: '2025-02-12',
    contentType: 'application/pdf',
    size: 9,
  }

  test("The current tenancy's lease", () => {
    setup({ leases: [lease] })
    const card = screen.getByRole('region', { name: 'Lease' })
    expect(within(card).getByText('Vuokrasopimus Aino K.')).toBeVisible()
    expect(within(card).getByText('12/02/2025 · PDF')).toBeVisible()
  })

  test('without a lease the card says it can be kept with the documents', () => {
    setup({})
    const card = screen.getByRole('region', { name: 'Lease' })
    expect(
      within(card).getByText(/can be kept with the flat's documents/),
    ).toBeVisible()
  })

  test('owners get the add action', () => {
    render(
      <TenancyPage
        view={pageView({
          role: 'owner',
          recording: false,
          canRecord: true,
          today: '2026-11-22',
          tenancies: [aino],
          rentExceptions: {},
          rents: {},
          occupants: {},
          fees: {},
        })}
        address="Kuusikuja 3 B 12"
        onBack={vi.fn()}
        leaseAdd={() => <a href="/new">Add the lease</a>}
      />,
    )
    expect(screen.getByRole('link', { name: 'Add the lease' })).toBeVisible()
  })

  test("A member sees the lease but can't add one", () => {
    render(
      <TenancyPage
        view={pageView({
          role: 'member',
          recording: false,
          canRecord: false,
          today: '2026-11-22',
          tenancies: [aino],
          rentExceptions: {},
          rents: {},
          occupants: {},
          fees: {},
          leases: [lease],
        })}
        address="Kuusikuja 3 B 12"
        onBack={vi.fn()}
        leaseAdd={() => <a href="/new">Add the lease</a>}
        leaseLink={(l, row) => <a href={`/documents/${l.id}`}>{row}</a>}
      />,
    )
    const card = screen.getByRole('region', { name: 'Lease' })
    expect(within(card).getByText('Vuokrasopimus Aino K.')).toBeVisible()
    expect(screen.queryByRole('link', { name: 'Add the lease' })).toBeNull()
  })
})

describe('The deposit return reminder', () => {
  const ended: Tenancy = {
    ...aino,
    validTo: '2026-12-31',
    noticeGivenBy: 'tenant',
    noticeDate: '2026-11-22',
    deposit: 178000,
  }

  function reminder(
    view: Partial<TestView>,
    role: 'owner' | 'member' = 'owner',
  ) {
    render(
      <TenancyPage
        view={pageView({
          role,
          recording: false,
          canRecord: role === 'owner',
          today: '2027-01-10',
          tenancies: [ended],
          rentExceptions: {},
          rents: {},
          occupants: {},
          fees: {},
          ...view,
        })}
        address="Kuusikuja 3 B 12"
        onBack={vi.fn()}
        returnAction={() => <a href="/deposit">Record the return</a>}
      />,
    )
  }

  test('The reminder after the last rent day', () => {
    reminder({})
    const card = screen.getByRole('region', { name: 'Deposit not returned' })
    expect(
      within(card).getByText(
        /Aino Koski: the deposit of €1,780.00 has not been returned/,
      ),
    ).toBeVisible()
    expect(within(card).getByText(/that is 14\/01\/2027/)).toBeVisible()
    expect(
      within(card).getByRole('link', { name: 'Record the return' }),
    ).toBeVisible()
  })

  test('No reminder before the last rent day', () => {
    reminder({ today: '2026-12-30' })
    expect(
      screen.queryByRole('region', { name: 'Deposit not returned' }),
    ).toBeNull()
  })

  test('The reminder stays while a new tenant lives in the flat', () => {
    const mikko: Tenancy = {
      ...aino,
      id: 't2',
      tenantName: 'Mikko Lehtinen',
      tenants: [tenantNamed('Mikko Lehtinen')],
      validFrom: '2027-01-05',
    }
    reminder({ today: '2027-01-20', tenancies: [mikko, ended] })
    expect(
      screen.getByRole('heading', { name: 'Mikko Lehtinen' }),
    ).toBeVisible()
    expect(
      screen.getByRole('region', { name: 'Deposit not returned' }),
    ).toBeVisible()
  })

  test('A tenancy without a deposit has no reminder', () => {
    reminder({ tenancies: [{ ...ended, deposit: null }] })
    expect(
      screen.queryByRole('region', { name: 'Deposit not returned' }),
    ).toBeNull()
  })

  test('a recorded return takes the reminder away and shows in the list', () => {
    const mikko: Tenancy = {
      ...aino,
      id: 't2',
      tenantName: 'Mikko Lehtinen',
      tenants: [tenantNamed('Mikko Lehtinen')],
      validFrom: '2027-01-05',
    }
    reminder({
      tenancies: [mikko, ended],
      depositReturns: {
        t1: { returnedOn: '2027-01-15', rentKept: 30000, damageKept: 20000 },
      },
    })
    expect(
      screen.queryByRole('region', { name: 'Deposit not returned' }),
    ).toBeNull()
    expect(
      screen.getByText('Deposit returned 15/01/2027: €1,280.00, €500.00 kept'),
    ).toBeVisible()
  })

  test('a member sees the reminder without the button', () => {
    reminder({}, 'member')
    expect(
      screen.getByRole('region', { name: 'Deposit not returned' }),
    ).toBeVisible()
    expect(screen.queryByRole('link', { name: 'Record the return' })).toBeNull()
  })
})

describe("How a tenancy's tenants are named", () => {
  test('Full names in the list of other tenancies', () => {
    const couple: Tenancy = {
      ...mikko,
      tenants: [tenantNamed('Aino Koski'), tenantNamed('Mikko Lehtinen')],
    }
    setup({ tenancies: [aino, couple] })
    const others = screen.getByRole('region', { name: 'Other tenancies' })
    expect(others).toHaveTextContent('Aino Koski and Mikko Lehtinen')
  })
})
