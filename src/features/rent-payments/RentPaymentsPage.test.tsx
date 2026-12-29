import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { Tenancy } from '#/features/tenancies/tenancy.repository.server'
import {
  RentPaymentsPage,
  rentYears,
  type RentPaymentsPageView,
} from './RentPaymentsPage'
import { tenantNamed } from '#/test/tenants'
import { RentMonthDetails } from './RentMonthDetails'

const markYearPaid = vi.fn<(input: { data: unknown }) => Promise<unknown>>()
vi.mock('./functions', () => ({
  markYearPaid: (input: { data: unknown }) => markYearPaid(input),
}))

// Links render as plain anchors; the router isn't under test here.
vi.mock('@tanstack/react-router', () => ({
  createLink:
    () =>
    (props: {
      children: ReactNode
      params: Record<string, string>
      current?: boolean
    }) => (
      <a
        href={`/month/${props.params.month}`}
        aria-current={props.current === true ? 'true' : undefined}
      >
        {props.children}
      </a>
    ),
}))

const aino: Tenancy = {
  id: 't1',
  propertyId: 'flat',

  tenants: [{ firstName: 'Aino', lastName: 'Koski', phone: null, email: null }],
  contractType: 'open_ended',
  contractMade: '2025-09-01',
  validFrom: '2025-10-01',
  validTo: null,
  termEnd: null,
  dueDay: 5,
  noticeGivenBy: null,
  noticeDate: null,
}

const view: RentPaymentsPageView = {
  today: '2026-01-20',
  canRecord: true,
  tenancies: [
    {
      ...aino,
      rent: [{ validFrom: '2025-10-01', validTo: null, value: 89000 }],
      rentExceptions: [],
      occupants: [],
      fees: [],
    },
  ],
  payments: [
    {
      id: 'p1',
      tenancyId: 't1',
      month: '2025-10',
      amount: 89000,
      paidOn: '2025-10-03',
      depositReturnId: null,
      recordedBy: 'Annika',
    },
    {
      id: 'p2',
      tenancyId: 't1',
      month: '2025-12',
      amount: 89000,
      paidOn: '2026-01-02',
      depositReturnId: null,
      recordedBy: 'Annika',
    },
  ],
}

beforeEach(() => {
  markYearPaid.mockReset()
})

function renderPage(year?: number) {
  const onYear = vi.fn()
  render(
    <RentPaymentsPage
      view={view}
      propertyId="flat"
      address="Kuusikuja 3 B 12"
      year={year}
      onBack={vi.fn()}
      onMonth={vi.fn()}
      onYear={onYear}
      onChanged={vi.fn()}
    />,
  )
  return { onYear }
}

describe('The rent payments as a table on wide screens', () => {
  test('sums what is paid for the months, not in the year', () => {
    renderPage(2025)
    // Shown by CSS from 1200 px, so it is hidden here.
    const table = within(
      screen.getByLabelText('Rent payments by month in one table'),
    )
    // December, paid on 2 January 2026, November not at all, and October.
    const rows = table.getAllByRole('row', { hidden: true })
    expect(rows).toHaveLength(5)
    expect(rows[1]).toHaveTextContent('December')
    expect(rows[1]).toHaveTextContent('02/01/2026')
    expect(rows[2]).toHaveTextContent('Late')
    expect(rows[2]).toHaveTextContent('€0.00')
    expect(rows[4]).toHaveTextContent('€1,780.00')
    expect(
      screen.getByRole('region', { name: 'Rent received in 2025' }),
    ).toHaveTextContent('€890.00')
    // One tenant all year: the name isn't given.
    expect(table.queryByText('Aino')).toBeNull()
  })

  test('names the tenants of a shared month and marks the open one', () => {
    const [current] = view.tenancies
    render(
      <RentPaymentsPage
        view={{
          ...view,
          tenancies: [
            {
              ...current,
              id: 't2',

              tenants: [tenantNamed('Liisa Lahti')],
              validFrom: '2025-10-16',
            },
            { ...current, validFrom: '2025-09-01', validTo: '2025-10-15' },
          ],
        }}
        propertyId="flat"
        address="Kuusikuja 3 B 12"
        year={2025}
        onBack={vi.fn()}
        onMonth={vi.fn()}
        onYear={vi.fn()}
        onChanged={vi.fn()}
        selected={{ tenancyId: 't1', month: '2025-10', details: () => null }}
      />,
    )
    const october = within(
      screen.getByLabelText('Rent payments by month in one table'),
    )
      .getAllByRole('row', { hidden: true })
      .filter((row) => row.textContent.includes('October'))
    expect(october).toHaveLength(2)
    expect(october[0]).toHaveTextContent('Liisa')
    expect(october[1]).toHaveTextContent('Aino')
    const link = (row: HTMLElement) =>
      within(row).getByRole('link', { hidden: true })
    expect(link(october[0])).not.toHaveAttribute('aria-current')
    expect(link(october[1])).toHaveAttribute('aria-current', 'true')
  })

  test('An open month still ahead', () => {
    render(
      <RentPaymentsPage
        view={view}
        propertyId="flat"
        address="Kuusikuja 3 B 12"
        year={2027}
        onBack={vi.fn()}
        onMonth={vi.fn()}
        onYear={vi.fn()}
        onChanged={vi.fn()}
        selected={{ tenancyId: 't1', month: '2027-01', details: () => null }}
      />,
    )
    const [year] = screen.getAllByRole('button', {
      name: '2027',
      hidden: true,
    })
    expect(year).toHaveAttribute('aria-pressed', 'true')
    const rows = within(
      screen.getByLabelText('Rent payments by month in one table'),
    ).getAllByRole('row', { hidden: true })
    // The headings, January and the sum.
    expect(rows).toHaveLength(3)
    expect(rows[1]).toHaveTextContent('January')
    expect(within(rows[1]).getByRole('link', { hidden: true })).toHaveAttribute(
      'aria-current',
      'true',
    )
  })
})

describe('The rent payments page', () => {
  test('a year ahead shows the current year', () => {
    renderPage(2027)
    expect(
      screen.getByRole('region', { name: 'Rent received in 2026' }),
    ).toBeVisible()
  })

  test('lists the months up to today with the rent received this year', () => {
    renderPage()
    expect(
      screen.getByRole('region', { name: 'Rent received in 2026' }),
    ).toHaveTextContent('€890.00')
    const months = within(screen.getByRole('list', { name: 'Months' }))
    expect(months.getAllByRole('listitem')).toHaveLength(1)
    expect(months.getByText('January')).toBeVisible()
    expect(screen.getByRole('note')).toHaveTextContent('January 2026')
  })

  test('A month not due yet gives its due date once', () => {
    render(
      <RentPaymentsPage
        view={{ ...view, today: '2026-01-03', payments: [view.payments[0]] }}
        propertyId="flat"
        address="Kuusikuja 3 B 12"
        year={undefined}
        onBack={vi.fn()}
        onMonth={vi.fn()}
        onYear={vi.fn()}
        onChanged={vi.fn()}
      />,
    )
    const january = within(screen.getByRole('list', { name: 'Months' }))
      .getByText('January')
      .closest('li')
    if (january === null) {
      throw new Error('no January row')
    }
    expect(january).toHaveTextContent('€890.00 · no payments recorded')
    expect(january.textContent.match(/05\/01|5\.1|5 Jan/g) ?? []).toHaveLength(
      1,
    )
  })

  test('the previous year shows its months and its unpaid month', () => {
    renderPage(2025)
    const items = within(
      screen.getByRole('list', { name: 'Months' }),
    ).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining('December'),
      expect.stringContaining('November'),
      expect.stringContaining('October'),
    ])
    expect(screen.getByRole('note')).toHaveTextContent('November 2025')
    expect(
      screen.getByRole('region', { name: 'Rent received in 2025' }),
    ).toHaveTextContent('€890.00')
  })

  test('choosing a year asks for it', async () => {
    const { onYear } = renderPage()
    await userEvent.setup().click(screen.getByRole('button', { name: '2025' }))
    expect(onYear).toHaveBeenCalledWith(2025)
  })

  test('the years are those in which a tenancy ran', () => {
    expect(rentYears([aino], [], '2026-01-20')).toEqual([2026, 2025])
    expect(rentYears([], [], '2026-01-20')).toEqual([])
  })

  test('Rent paid in advance before the tenancy', () => {
    const fromJanuary = { ...aino, validFrom: '2026-01-01' }
    expect(
      rentYears([fromJanuary], [{ paidOn: '2025-12-28' }], '2026-01-20'),
    ).toEqual([2026, 2025])
  })
})

describe("Marking a year's rent as paid", () => {
  /** A tenancy from 2014 with a rent of 700 € and none of its months paid. */
  const late = (id: string, from: string, to: string | null, name: string) => ({
    ...aino,
    id,

    tenants: [tenantNamed(name)],
    validFrom: from,
    validTo: to,
    rent: [{ validFrom: from, validTo: null, value: 70000 }],
  })
  const old: RentPaymentsPageView = {
    today: '2026-01-20',
    canRecord: true,
    tenancies: [
      {
        ...late('t1', '2014-01-01', null, 'Aino Koski'),
        rentExceptions: [],
        occupants: [],
        fees: [],
      },
    ],
    payments: [],
  }

  function renderYear(
    page: RentPaymentsPageView,
    year: number,
    onChanged = vi.fn(),
  ) {
    const element = (shown: RentPaymentsPageView) => (
      <RentPaymentsPage
        view={shown}
        propertyId="flat"
        address="Kuusikuja 3 B 12"
        year={year}
        onBack={vi.fn()}
        onMonth={vi.fn()}
        onYear={vi.fn()}
        onChanged={onChanged}
      />
    )
    const { rerender } = render(element(page))
    return {
      onChanged,
      /** Shows the page with the data read again. */
      showAgain: (next: RentPaymentsPageView) => {
        rerender(element(next))
      },
    }
  }

  const open = async () => {
    const user = userEvent.setup()
    await user.click(
      screen.getByRole('button', { name: 'Mark rent for 2014 as paid' }),
    )
    return user
  }

  test('No month ticked', async () => {
    renderYear(old, 2014)
    const user = await open()
    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.getAllByRole('checkbox')).toHaveLength(12)
    expect(dialog.getByText(/Total.*€8,400\.00/)).toBeVisible()

    for (const box of dialog.getAllByRole('checkbox')) {
      await user.click(box)
    }
    expect(dialog.getByText(/Total.*€0\.00/)).toBeVisible()
    expect(dialog.getByRole('button', { name: 'Save payments' })).toBeDisabled()
  })

  test('Leaving a month out leaves it out of the total and the save', async () => {
    markYearPaid.mockResolvedValue({ ok: true, count: 11 })
    const { onChanged } = renderYear(old, 2014)
    const user = await open()
    const dialog = within(screen.getByRole('dialog'))
    await user.click(dialog.getByRole('checkbox', { name: /March/ }))
    expect(dialog.getByText(/Total.*€7,700\.00/)).toBeVisible()

    await user.click(dialog.getByRole('button', { name: 'Save payments' }))
    const sent = (
      markYearPaid.mock.calls[0] as [{ data: { months: { month: string }[] } }]
    )[0].data
    expect(sent.months).toHaveLength(11)
    expect(sent.months.map((month) => month.month)).not.toContain('2014-03')
    expect(onChanged).toHaveBeenCalled()
  })

  test('Two tenants in the year', async () => {
    const two: RentPaymentsPageView = {
      ...old,
      tenancies: [
        {
          ...late('t2', '2014-06-16', null, 'Liisa Lahti'),
          rentExceptions: [],
          occupants: [],
          fees: [],
        },
        {
          ...late('t1', '2014-01-01', '2014-06-15', 'Aino Koski'),
          rentExceptions: [],
          occupants: [],
          fees: [],
        },
      ],
    }
    renderYear(two, 2014)
    await open()
    const dialog = within(screen.getByRole('dialog'))
    const headings = dialog
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent)
    expect(headings).toEqual(['Aino', 'Liisa'])

    const listed = (tenant: string) =>
      within(dialog.getByRole('list', { name: tenant }))
        .getAllByRole('listitem')
        .map((item) => item.textContent)
    // June by days: 15 of its 30 days for both.
    expect(listed('Aino')).toEqual([
      'January€700.00',
      'February€700.00',
      'March€700.00',
      'April€700.00',
      'May€700.00',
      'June€350.00',
    ])
    expect(listed('Liisa')).toEqual([
      'June€350.00',
      'July€700.00',
      'August€700.00',
      'September€700.00',
      'October€700.00',
      'November€700.00',
      'December€700.00',
    ])
  })

  test('Months with fees say that the fees are in the payment', async () => {
    const hint = 'The rent and the fees'
    const [tenancy] = old.tenancies
    renderYear(
      {
        ...old,
        tenancies: [
          {
            ...tenancy,
            fees: [
              {
                id: 'water',
                kind: 'water',
                basis: 'fixed',
                description: null,
                amounts: [
                  { validFrom: '2014-01-01', validTo: null, value: 2000 },
                ],
              },
            ],
          },
        ],
      },
      2014,
    )
    await open()
    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.getByText(new RegExp(hint, 'i'))).toBeVisible()
    expect(dialog.getAllByText('€720.00')).toHaveLength(12)
  })

  test('One unpaid month is recorded on its own', () => {
    renderYear(
      {
        ...old,
        payments: Array.from({ length: 11 }, (_, i) => ({
          id: `p${String(i)}`,
          tenancyId: 't1',
          month: `2014-${String(i + 2).padStart(2, '0')}`,
          amount: 70000,
          paidOn: '2014-06-01',
          depositReturnId: null,
          recordedBy: 'Annika',
        })),
      },
      2014,
    )
    expect(
      screen.queryByRole('button', { name: /Mark rent for 2014/ }),
    ).toBeNull()
  })

  test("Someone who can't record isn't offered it", () => {
    renderYear({ ...old, canRecord: false }, 2014)
    expect(
      screen.queryByRole('button', { name: /Mark rent for 2014/ }),
    ).toBeNull()
  })

  test('More than 24 months to mark', async () => {
    // Three tenants a month until the 26th in September: the oldest 24 are
    // January's to August's.
    const day = (n: number) => String(n).padStart(2, '0')
    const tenancies = Array.from({ length: 9 }, (_, i) => i + 1)
      .flatMap((month) =>
        [
          [1, 10],
          [11, 20],
          [21, 28],
        ].map(([from, to]) => ({
          ...late(
            `t${String(month)}-${String(from)}`,
            `2014-${day(month)}-${day(from)}`,
            `2014-${day(month)}-${day(to)}`,
            `Tenant ${String(month)}`,
          ),
          rentExceptions: [],
          occupants: [],
          fees: [],
        })),
      )
      .slice(0, 26)
    markYearPaid.mockResolvedValue({ ok: true, count: 24 })
    const { showAgain } = renderYear({ ...old, tenancies }, 2014)
    const user = await open()
    const boxes = within(screen.getByRole('dialog')).getAllByRole('checkbox')
    expect(boxes).toHaveLength(24)
    expect(boxes.at(-1)).toHaveAccessibleName(/August/)

    await user.click(screen.getByRole('button', { name: 'Save payments' }))
    const { months } = (
      markYearPaid.mock.calls[0] as [
        {
          data: {
            months: { tenancyId: string; month: string; amount: number }[]
          }
        },
      ]
    )[0].data
    expect(months).toHaveLength(24)
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
    showAgain({
      ...old,
      tenancies,
      payments: months.map((month, i) => ({
        ...month,
        id: `p${String(i)}`,
        paidOn: `${month.month}-28`,
        depositReturnId: null,
        recordedBy: 'Annika',
      })),
    })
    await open()
    const rest = within(screen.getByRole('dialog')).getAllByRole('checkbox')
    expect(rest).toHaveLength(2)
    for (const box of rest) {
      expect(box).toHaveAccessibleName(/September/)
    }
  })

  test('what was left out stays left out when the payments changed', async () => {
    markYearPaid.mockResolvedValue({
      ok: false,
      reason: 'rent_payments_changed',
    })
    const { onChanged } = renderYear(old, 2014)
    const user = await open()
    const dialog = within(screen.getByRole('dialog'))
    await user.click(dialog.getByRole('checkbox', { name: /March/ }))
    await user.click(dialog.getByRole('button', { name: 'Save payments' }))

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'The details have changed',
    )
    expect(onChanged).toHaveBeenCalled()
    expect(dialog.getByRole('checkbox', { name: /March/ })).not.toBeChecked()
  })
})

describe("How a tenancy's tenants are named", () => {
  const ainoFor = (
    id: string,
    name: string,
    validFrom: string,
    validTo: string | null,
  ) => ({
    ...aino,
    id,
    tenants: [tenantNamed(name)],
    validFrom,
    validTo,
    rent: [{ validFrom, validTo: null, value: 89000 }],
    rentExceptions: [],
    occupants: [],
    fees: [],
  })
  /** One Aino moved out in the middle of February and another moved in. */
  const twoAinos: RentPaymentsPageView = {
    today: '2026-03-20',
    canRecord: true,
    tenancies: [
      ainoFor('t2', 'Aino Virtanen', '2026-02-15', null),
      ainoFor('t1', 'Aino Koski', '2025-10-01', '2026-02-14'),
    ],
    payments: [],
  }

  function renderTwoAinos() {
    render(
      <RentPaymentsPage
        view={twoAinos}
        propertyId="flat"
        address="Kuusikuja 3 B 12"
        year={2026}
        onBack={vi.fn()}
        onMonth={vi.fn()}
        onYear={vi.fn()}
        onChanged={vi.fn()}
      />,
    )
  }

  test('Consecutive tenants with the same first name', () => {
    renderTwoAinos()
    const february = (rows: HTMLElement[]) =>
      rows.filter((row) => row.textContent.includes('February'))
    const listed = february(
      within(screen.getByRole('list', { name: 'Months' })).getAllByRole(
        'listitem',
      ),
    )
    // Shown by CSS from 1200 px, so it is hidden here.
    const inTable = february(
      within(
        screen.getByLabelText('Rent payments by month in one table'),
      ).getAllByRole('row', { hidden: true }),
    )
    for (const rows of [listed, inTable]) {
      expect(rows).toHaveLength(2)
      expect(rows[0]).toHaveTextContent('Aino Virtanen')
      expect(rows[1]).toHaveTextContent('Aino Koski')
    }
  })

  test('the open month and its payment dialog give the full name', async () => {
    const [virtanen] = twoAinos.tenancies
    render(
      <RentPaymentsPage
        view={twoAinos}
        propertyId="flat"
        address="Kuusikuja 3 B 12"
        year={2026}
        onBack={vi.fn()}
        onMonth={vi.fn()}
        onYear={vi.fn()}
        onChanged={vi.fn()}
        selected={{
          tenancyId: 't2',
          month: '2026-02',
          details: (tenantName) => (
            <RentMonthDetails
              view={{
                role: 'owner',
                recording: false,
                canRecord: true,
                today: twoAinos.today,
                tenancy: virtanen,
                month: '2026-02',
                payments: [],
              }}
              propertyId="flat"
              address="Kuusikuja 3 B 12"
              tenantName={tenantName}
              onBack={vi.fn()}
              onClose={vi.fn()}
              onChanged={vi.fn()}
            />
          ),
        }}
      />,
    )
    expect(screen.getByText('Kuusikuja 3 B 12 · Aino Virtanen')).toBeVisible()
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Add rent payment' }))
    expect(
      within(screen.getByRole('dialog')).getByText('Aino Virtanen'),
    ).toBeVisible()
  })

  test('marking the year as paid gives both full names', async () => {
    renderTwoAinos()
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Mark rent for 2026 as paid' }))
    expect(
      within(screen.getByRole('dialog'))
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(['Aino Koski', 'Aino Virtanen'])
  })
})
