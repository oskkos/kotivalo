import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { TenancyPeriods } from '#/features/tenancies/month'
import type { Tenancy } from '#/features/tenancies/tenancy.repository.server'
import { RecordPaymentDialog } from './RecordPaymentDialog'
import { RentMonthDetails, type RentMonthView } from './RentMonthDetails'

// The tests' language is English, so the page is in English.
const recordRentPayment =
  vi.fn<(input: { data: unknown }) => Promise<unknown>>()
const deleteRentPayment =
  vi.fn<(input: { data: unknown }) => Promise<unknown>>()
vi.mock('./functions', () => ({
  recordRentPayment: (input: { data: unknown }) => recordRentPayment(input),
  deleteRentPayment: (input: { data: unknown }) => deleteRentPayment(input),
}))

const aino: Tenancy = {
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
}

const view = (
  over: Partial<RentMonthView> = {},
  periods: Partial<TenancyPeriods> = {},
): RentMonthView => ({
  role: 'owner',
  recording: false,
  canRecord: true,
  today: '2026-11-22',
  tenancy: {
    ...aino,
    rent: [{ validFrom: '2025-03-01', validTo: null, value: 89000 }],
    rentExceptions: [],
    occupants: [],
    fees: [],
    ...periods,
  },
  month: '2026-11',
  payments: [
    {
      id: 'p1',
      tenancyId: 't1',
      month: '2026-11',
      amount: 50000,
      paidOn: '2026-11-04',
      depositReturnId: null,
      recordedBy: 'Annika',
    },
  ],
  ...over,
})

const feesFixture = [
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
]
const twoOccupants = [{ validFrom: '2025-03-01', validTo: null, value: 2 }]

function renderPage(v = view()) {
  const onChanged = vi.fn(() => Promise.resolve())
  render(
    <RentMonthDetails
      view={v}
      propertyId="flat"
      address="Kuusikuja 3 B 12"
      onBack={vi.fn()}
      onClose={vi.fn()}
      onChanged={onChanged}
      exceptionAdd={
        v.role === 'owner' ? (
          <a href="/one-off">One-off rent for this month</a>
        ) : undefined
      }
      exceptionLink={
        v.role === 'owner'
          ? (row) => <a href="/one-off?month">{row}</a>
          : undefined
      }
    />,
  )
  return { user: userEvent.setup(), onChanged }
}

beforeEach(() => {
  recordRentPayment.mockReset()
  deleteRentPayment.mockReset()
})

describe("The month's rent payments page", () => {
  test('The breakdown of the rent and the fees', () => {
    renderPage(view({}, { fees: feesFixture, occupants: twoOccupants }))
    const summary = screen.getByRole('region', { name: "The month's rent" })
    expect(summary).toHaveTextContent('Expected€949.00')
    expect(summary).toHaveTextContent('Paid€500.00')
    expect(summary).toHaveTextContent('Outstanding€449.00')
    const breakdown = within(summary).getByRole('list', {
      name: 'Breakdown of the rent and fees',
    })
    expect(
      within(breakdown)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'Rent€890.00',
      'Water charge · 2 × €22.00€44.00',
      'Parking space€15.00',
      'The fees on the tenancy page',
    ])
    expect(
      within(breakdown).getByRole('link', {
        name: 'The fees on the tenancy page',
      }),
    ).toHaveAttribute('href', '/properties/flat/tenancy/t1')
  })

  test('The rent and the fees as one payment', async () => {
    const { user } = renderPage(
      view({ payments: [] }, { fees: feesFixture, occupants: twoOccupants }),
    )
    await user.click(
      screen.getByRole('button', {
        name: /Record payment|Mark as paid|Add rent payment/,
      }),
    )
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('textbox', { name: /Amount/ })).toHaveValue(
      '949.00',
    )
    expect(
      within(dialog).getByText(
        'The rent and the fees on top of the rent are recorded as one payment.',
      ),
    ).toBeVisible()
  })

  test('a month without fees shows no breakdown', () => {
    renderPage()
    expect(
      screen.queryByRole('list', { name: 'Breakdown of the rent and fees' }),
    ).toBeNull()
  })

  test("The month's payments", () => {
    renderPage()
    expect(screen.getByRole('heading', { name: 'November rent' })).toBeVisible()
    expect(screen.getByText('Kuusikuja 3 B 12 · Aino Koski')).toBeVisible()
    expect(screen.getByText('Due 05/11/2026')).toBeVisible()
    expect(screen.getByText('Partly paid')).toBeVisible()
    const summary = screen.getByRole('region', { name: "The month's rent" })
    expect(summary).toHaveTextContent('Expected€890.00')
    expect(summary).toHaveTextContent('Paid€500.00')
    expect(summary).toHaveTextContent('Outstanding€390.00')
    expect(
      screen.getByText('Paid 04/11/2026 · recorded by Annika'),
    ).toBeVisible()
  })

  test("A member sees the payments but can't change them", () => {
    renderPage(view({ role: 'member', canRecord: false }))
    expect(
      screen.getByText('Paid 04/11/2026 · recorded by Annika'),
    ).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Add rent payment' }),
    ).toBeNull()
    expect(
      screen.queryByRole('button', { name: /Delete the payment/ }),
    ).toBeNull()
    expect(
      screen.getByText(
        "You can't record anything for this flat. An owner can give you recording rights.",
      ),
    ).toBeVisible()
  })

  test('a month without payments says so', () => {
    renderPage(view({ payments: [] }))
    expect(screen.getByText('No payments recorded.')).toBeVisible()
    expect(screen.getByText('17 days late')).toBeVisible()
  })
})

describe('Deleting a rent payment', () => {
  test('deletes a payment after the confirmation', async () => {
    deleteRentPayment.mockResolvedValue({ ok: true })
    const { user, onChanged } = renderPage()
    await user.click(
      screen.getByRole('button', {
        name: 'Delete the payment of €500.00, 04/11/2026',
      }),
    )
    const dialog = screen.getByRole('dialog', { name: 'Delete the payment?' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => {
      expect(onChanged).toHaveBeenCalled()
    })
    expect(deleteRentPayment).toHaveBeenCalledWith({
      data: { propertyId: 'flat', paymentId: 'p1' },
    })
  })
  test("A payment from the deposit can't be deleted on its own", () => {
    renderPage(
      view({
        payments: [
          {
            id: 'p2',
            tenancyId: 't1',
            month: '2026-11',
            amount: 30000,
            paidOn: '2027-01-15',
            depositReturnId: 'r1',
            recordedBy: 'Annika',
          },
          {
            id: 'p1',
            tenancyId: 't1',
            month: '2026-11',
            amount: 50000,
            paidOn: '2026-11-04',
            depositReturnId: null,
            recordedBy: 'Annika',
          },
        ],
      }),
    )
    expect(screen.getByText('From the deposit')).toBeVisible()
    expect(
      screen.getAllByRole('button', { name: /^Delete the payment/ }),
    ).toHaveLength(1)
  })
})

describe('Recording a rent payment', () => {
  function renderDialog(
    missing: number | undefined,
    dueDate = '2026-11-05',
    today = '2026-11-22',
  ) {
    const onDone = vi.fn(() => Promise.resolve())
    render(
      <RecordPaymentDialog
        propertyId="flat"
        tenancy={aino}
        month="2026-11"
        missing={missing}
        dueDate={dueDate}
        today={today}
        open
        onClose={vi.fn()}
        onDone={onDone}
      />,
    )
    return { user: userEvent.setup(), onDone }
  }

  test('defaults to the missing amount and the due date', async () => {
    recordRentPayment.mockResolvedValue({ ok: true, paymentId: 'p2' })
    const { user, onDone } = renderDialog(39000)
    expect(
      screen.getByRole('dialog', { name: 'November rent paid' }),
    ).toBeVisible()
    expect(screen.getByRole('textbox', { name: 'Amount (€)' })).toHaveValue(
      '390.00',
    )
    expect(screen.getByRole('textbox', { name: 'Payment date' })).toHaveValue(
      '05/11/2026',
    )
    await user.click(screen.getByRole('button', { name: 'Save payment' }))
    await waitFor(() => {
      expect(onDone).toHaveBeenCalled()
    })
    expect(recordRentPayment).toHaveBeenCalledWith({
      data: {
        propertyId: 'flat',
        tenancyId: 't1',
        month: '2026-11',
        amount: '390.00',
        paidOn: '05/11/2026',
      },
    })
  })

  test('A past month defaults to its due date', () => {
    renderDialog(39000, '2025-03-05', '2026-12-22')
    expect(screen.getByRole('textbox', { name: 'Payment date' })).toHaveValue(
      '05/03/2025',
    )
  })

  test('Before the due date the date defaults to today', () => {
    renderDialog(39000, '2026-11-05', '2026-11-03')
    expect(screen.getByRole('textbox', { name: 'Payment date' })).toHaveValue(
      '03/11/2026',
    )
  })

  test('Rent paid in advance defaults to today', () => {
    renderDialog(39000, '2027-01-05', '2026-12-22')
    expect(screen.getByRole('textbox', { name: 'Payment date' })).toHaveValue(
      '22/12/2026',
    )
  })

  test("The first month defaults to the tenancy's start", () => {
    renderDialog(39000, '2026-11-15', '2026-11-22')
    expect(screen.getByRole('textbox', { name: 'Payment date' })).toHaveValue(
      '15/11/2026',
    )
  })

  test('A payment date in the future is refused', async () => {
    recordRentPayment.mockResolvedValue({
      ok: false,
      reason: 'rent_payment_date_in_future',
    })
    const { user } = renderDialog(39000)
    await user.click(screen.getByRole('button', { name: 'Save payment' }))
    expect(
      await screen.findByText("The payment date can't be in the future."),
    ).toBeVisible()
  })

  test('the amount is empty without a rent', () => {
    renderDialog(undefined)
    expect(screen.getByRole('textbox', { name: 'Amount (€)' })).toHaveValue('')
  })
})

describe('The month rent with a one-off rent', () => {
  const december = (
    over: Partial<RentMonthView> = {},
    periods: Partial<TenancyPeriods> = {},
  ) =>
    view(
      { month: '2026-12', today: '2026-12-20', payments: [], ...over },
      {
        rentExceptions: [
          { id: 'e1', month: '2026-12', amount: 60000, note: 'Remontti' },
        ],
        ...periods,
      },
    )

  test('the breakdown shows the one-off rent, the usual rent and the note', () => {
    renderPage(december())
    const breakdown = screen.getByRole('list', {
      name: 'Breakdown of the rent and fees',
    })
    const rent = within(breakdown).getAllByRole('listitem')[0]
    expect(rent).toHaveTextContent('€600.00')
    expect(rent).toHaveTextContent('One-off month, usually €890.00')
    expect(rent).toHaveTextContent('Remontti')
    expect(
      screen.getByRole('region', { name: "The month's rent" }),
    ).toHaveTextContent('Expected€600.00')
  })

  test('an owner opens the one-off rent from its row, and is not offered to add one', () => {
    renderPage(december())
    expect(
      within(
        screen.getByRole('list', { name: 'Breakdown of the rent and fees' }),
      ).getByRole('link', { name: /Remontti/ }),
    ).toBeVisible()
    expect(
      screen.queryByRole('link', { name: 'One-off rent for this month' }),
    ).toBeNull()
  })

  test('A discount set from the month payments page: a month without one offers to set it', () => {
    renderPage(view())
    expect(
      screen.getByRole('link', { name: 'One-off rent for this month' }),
    ).toBeVisible()
    // Without fees or a one-off rent there is no breakdown.
    expect(
      screen.queryByRole('list', { name: 'Breakdown of the rent and fees' }),
    ).toBeNull()
  })

  test('A member sees the payments but can not set a one-off rent', () => {
    renderPage(december({ role: 'member', canRecord: false }))
    expect(
      screen.getByRole('list', { name: 'Breakdown of the rent and fees' }),
    ).toHaveTextContent('Remontti')
    expect(screen.queryByRole('link', { name: /Remontti/ })).toBeNull()
    expect(
      screen.queryByRole('link', { name: 'One-off rent for this month' }),
    ).toBeNull()
  })

  test('a rent-free month shows its status without payments to make', () => {
    renderPage(
      december(
        {},
        {
          rentExceptions: [
            { id: 'e1', month: '2026-12', amount: 0, note: null },
          ],
        },
      ),
    )
    expect(
      screen.getByRole('region', { name: "The month's rent" }),
    ).toHaveTextContent('Expected€0.00')
  })
})
