import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import {
  removeTenancyRentException,
  setTenancyRentException,
} from './functions'
import { RentExceptionForm } from './RentExceptionForm'
import type { Tenancy } from './tenancy.repository.server'

// The tests' language is English, so the form is in English.

vi.mock('#/lib/client-log', () => ({ clientLog: { error: vi.fn() } }))
vi.mock('./functions', () => ({
  setTenancyRentException: vi.fn(),
  removeTenancyRentException: vi.fn(),
}))
const set = vi.mocked(setTenancyRentException)
const remove = vi.mocked(removeTenancyRentException)

afterEach(() => {
  vi.clearAllMocks()
})

const aino: Tenancy = {
  id: 't1',
  propertyId: 'flat',
  tenantName: 'Aino Koski',
  tenantPhone: null,
  tenantEmail: null,
  tenants: [{ firstName: 'Aino', lastName: 'Koski', phone: null, email: null }],
  contractType: 'open_ended',
  contractMade: '2026-02-12',
  validFrom: '2026-03-01',
  validTo: null,
  termEnd: null,
  dueDay: 5,
  noticeGivenBy: null,
  noticeDate: null,
  deposit: null,
}

function setup(
  over: {
    exceptions?: {
      id: string
      month: string
      amount: number
      note: string | null
    }[]
    month?: string
  } = {},
) {
  const user = userEvent.setup()
  const onDone = vi.fn(() => Promise.resolve())
  const onClose = vi.fn()
  render(
    <RentExceptionForm
      propertyId="flat"
      address="Kuusikuja 3 B 12"
      tenancy={aino}
      rents={[{ validFrom: '2026-03-01', validTo: null, value: 89000 }]}
      rentExceptions={over.exceptions ?? []}
      today="2026-12-03"
      initialMonth={over.month ?? '2026-12'}
      onDone={onDone}
      onClose={onClose}
    />,
  )
  return { user, onDone, onClose }
}

const amount = () =>
  screen.getByRole('textbox', { name: 'Rent for this month' })

describe('A one-off rent for a month', () => {
  test('Adding a one-off month from the rent card', async () => {
    set.mockResolvedValue({ ok: true })
    const { user, onDone } = setup({ month: '2027-01' })
    expect(screen.getByText('usually €890.00')).toBeVisible()
    await user.type(amount(), '600')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Difference from usual -€290.00',
    )
    await user.type(
      screen.getByRole('textbox', { name: 'Note (optional)' }),
      'Remontti',
    )
    await user.click(screen.getByRole('button', { name: 'Save one-off month' }))
    expect(set).toHaveBeenCalledWith({
      data: {
        propertyId: 'flat',
        tenancyId: 't1',
        month: '2027-01',
        amount: '600',
        note: 'Remontti',
      },
    })
    expect(onDone).toHaveBeenCalledOnce()
  })

  test('a month outside the tenancy says so and can not be saved', () => {
    setup({ month: '2026-01' })
    expect(screen.getByText('This month has no amount.')).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Save one-off month' }),
    ).toBeDisabled()
  })

  test("The rent periods' own amount is refused", async () => {
    set.mockResolvedValue({ ok: false, reason: 'month_exception_same_amount' })
    const { user, onDone } = setup()
    await user.type(amount(), '890')
    await user.click(screen.getByRole('button', { name: 'Save one-off month' }))
    expect(
      await screen.findByText(
        "The amount is the same as the month's usual amount. Enter a different amount.",
      ),
    ).toBeVisible()
    expect(onDone).not.toHaveBeenCalled()
  })

  test('the form says what not to write in the note', () => {
    setup()
    expect(
      screen.getByText(
        "Don't write health or other sensitive details in the note.",
      ),
    ).toBeVisible()
  })

  test('closing does not save', async () => {
    const { user, onClose } = setup()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledOnce()
    expect(set).not.toHaveBeenCalled()
  })
})

describe('Removing a one-off rent', () => {
  const exceptions = [
    { id: 'e1', month: '2026-12', amount: 60000, note: 'Remontti' },
  ]

  test('an existing one-off rent is filled in, with a way to remove it', () => {
    setup({ exceptions })
    expect(amount()).toHaveValue('600.00')
    expect(
      screen.getByRole('textbox', { name: 'Note (optional)' }),
    ).toHaveValue('Remontti')
    expect(screen.getByRole('button', { name: 'Remove' })).toBeVisible()
  })

  test('Removing a discount', async () => {
    remove.mockResolvedValue({ ok: true })
    const { user, onDone } = setup({ exceptions })
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(
      screen.getByText('December 2026: the amount goes back to €890.00.'),
    ).toBeVisible()
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Remove',
      }),
    )
    expect(remove).toHaveBeenCalledWith({
      data: { propertyId: 'flat', tenancyId: 't1', exceptionId: 'e1' },
    })
    expect(onDone).toHaveBeenCalledOnce()
  })
})
