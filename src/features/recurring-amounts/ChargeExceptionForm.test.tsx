import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { ChargeExceptionForm } from './ChargeExceptionForm'
import { removeChargeException, setChargeException } from './functions'
import type { RecurringAmountsView } from './recurring-amounts.server'

// jsdom's browser language is English, so the form is in English.

vi.mock('#/lib/client-log', () => ({ clientLog: { error: vi.fn() } }))
vi.mock('./functions', () => ({
  setChargeException: vi.fn(),
  removeChargeException: vi.fn(),
}))
const set = vi.mocked(setChargeException)
const remove = vi.mocked(removeChargeException)

afterEach(() => {
  vi.clearAllMocks()
})

const view: RecurringAmountsView = {
  role: 'owner',
  recording: false,
  canRecord: true,
  today: '2026-11-23',
  ownershipStart: '2025-03-01',
  capitalised: 0,
  exceptions: {},
  amounts: {
    maintenance_charge: [
      { validFrom: '2026-01-01', validTo: null, value: 21400 },
    ],
  },
  financingCharges: [
    {
      id: 'julkisivu',
      name: 'Julkisivu',
      periods: [{ validFrom: '2026-01-01', validTo: null, value: 4200 }],
    },
  ],
  treatments: [],
}

function setup(
  data = view,
  initial: { charge?: string; month?: string } = {
    charge: 'maintenance',
    month: '2026-03',
  },
) {
  const user = userEvent.setup()
  const onDone = vi.fn(() => Promise.resolve())
  const onClose = vi.fn()
  render(
    <ChargeExceptionForm
      propertyId="flat"
      view={data}
      address="Kuusikuja 3 B 12"
      initial={initial}
      onDone={onDone}
      onClose={onClose}
    />,
  )
  return { user, onDone, onClose }
}

const amount = () =>
  screen.getByRole('textbox', { name: 'Amount for this month' })

describe('A one-off charge for a month', () => {
  test('Adding a one-off month from the charge amounts page', async () => {
    set.mockResolvedValue({ ok: true })
    const { user, onDone } = setup()
    expect(screen.getByText('usually €214.00')).toBeVisible()
    await user.type(amount(), '0')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Difference from usual -€214.00',
    )
    await user.type(
      screen.getByRole('textbox', { name: 'Note (optional)' }),
      '  Vastikevapaa kuukausi ',
    )
    await user.click(screen.getByRole('button', { name: 'Save one-off month' }))
    expect(set).toHaveBeenCalledWith({
      data: {
        propertyId: 'flat',
        charge: 'maintenance',
        month: '2026-03',
        amount: '0',
        note: '  Vastikevapaa kuukausi ',
      },
    })
    expect(onDone).toHaveBeenCalledOnce()
  })

  test('the form says what not to write in the note', () => {
    setup()
    expect(
      screen.getByText(
        "Don't write health or other sensitive details in the note.",
      ),
    ).toBeVisible()
  })

  test('another charge can be chosen, and it shows its own usual amount', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Julkisivu' }))
    expect(screen.getByText('usually €42.00')).toBeVisible()
  })

  test('a month without an amount says so and can not be saved', () => {
    setup(view, { charge: 'maintenance', month: '2025-06' })
    expect(screen.getByText('This month has no amount.')).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Save one-off month' }),
    ).toBeDisabled()
  })

  test("The periods' own amount is refused", async () => {
    set.mockResolvedValue({ ok: false, reason: 'month_exception_same_amount' })
    const { user, onDone } = setup()
    await user.type(amount(), '214')
    await user.click(screen.getByRole('button', { name: 'Save one-off month' }))
    expect(
      await screen.findByText(
        "The amount is the same as the month's usual amount. Enter a different amount.",
      ),
    ).toBeVisible()
    expect(onDone).not.toHaveBeenCalled()
  })

  test('an invalid amount is refused before the server is called', async () => {
    const { user } = setup()
    await user.type(amount(), 'abc')
    await user.click(screen.getByRole('button', { name: 'Save one-off month' }))
    expect(set).not.toHaveBeenCalled()
  })

  test('a refusal for a financing charge that is not found is an alert', async () => {
    set.mockResolvedValue({ ok: false, reason: 'financing_charge_not_found' })
    const { user } = setup()
    await user.type(amount(), '0')
    await user.click(screen.getByRole('button', { name: 'Save one-off month' }))
    expect(await screen.findByRole('alert')).toBeVisible()
  })
})

describe('Setting a month again replaces its one-off amount', () => {
  const withOneOff: RecurringAmountsView = {
    ...view,
    exceptions: {
      maintenance: [
        {
          id: 'e1',
          month: '2026-03',
          amount: 0,
          note: 'Vastikevapaa kuukausi',
        },
      ],
    },
  }

  test('an existing one-off month is filled in', () => {
    setup(withOneOff)
    expect(amount()).toHaveValue('0.00')
    expect(
      screen.getByRole('textbox', { name: 'Note (optional)' }),
    ).toHaveValue('Vastikevapaa kuukausi')
    expect(screen.getByRole('button', { name: 'Remove' })).toBeVisible()
  })

  test('choosing a month with no one-off month clears the fields and the remove button', async () => {
    const { user } = setup(withOneOff)
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Month' }),
      'April',
    )
    expect(amount()).toHaveValue('')
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull()
  })
})

describe('Removing a one-off charge', () => {
  const withOneOff: RecurringAmountsView = {
    ...view,
    exceptions: {
      maintenance: [{ id: 'e1', month: '2026-03', amount: 0, note: null }],
    },
  }

  test('Removing a charge-free month', async () => {
    remove.mockResolvedValue({ ok: true })
    const { user, onDone } = setup(withOneOff)
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(
      screen.getByText('March 2026: the amount goes back to €214.00.'),
    ).toBeVisible()
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Remove',
      }),
    )
    expect(remove).toHaveBeenCalledWith({
      data: { propertyId: 'flat', exceptionId: 'e1' },
    })
    expect(onDone).toHaveBeenCalledOnce()
  })

  test('cancelling the confirmation removes nothing', async () => {
    const { user } = setup(withOneOff)
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(remove).not.toHaveBeenCalled()
  })
})

describe('Opened from the income and costs page', () => {
  test("the form shows the link to the charge's page it is given", () => {
    render(
      <ChargeExceptionForm
        propertyId="flat"
        view={view}
        address="Kuusikuja 3 B 12"
        initial={{ charge: 'maintenance', month: '2026-03' }}
        onDone={() => Promise.resolve()}
        onClose={vi.fn()}
        pageLink={<a href="/page">Open the page</a>}
      />,
    )
    expect(screen.getByRole('link', { name: 'Open the page' })).toBeVisible()
  })

  test('without it the form has no link', () => {
    render(
      <ChargeExceptionForm
        propertyId="flat"
        view={view}
        address="Kuusikuja 3 B 12"
        initial={{ charge: 'maintenance', month: '2026-03' }}
        onDone={() => Promise.resolve()}
        onClose={vi.fn()}
      />,
    )
    expect(screen.queryByRole('link')).toBeNull()
  })
})
