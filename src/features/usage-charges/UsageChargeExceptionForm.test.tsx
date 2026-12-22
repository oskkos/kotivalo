import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import {
  removeUsageChargeException,
  setUsageChargeException,
} from './functions'
import type { UsageChargePeriods } from './months'
import { UsageChargeExceptionForm } from './UsageChargeExceptionForm'

// jsdom's browser language is English, so the form is in English.

vi.mock('#/lib/client-log', () => ({ clientLog: { error: vi.fn() } }))
vi.mock('./functions', () => ({
  setUsageChargeException: vi.fn(),
  removeUsageChargeException: vi.fn(),
}))
const set = vi.mocked(setUsageChargeException)
const remove = vi.mocked(removeUsageChargeException)

afterEach(() => {
  vi.clearAllMocks()
})

const water: UsageChargePeriods = {
  id: 'water',
  kind: 'water',
  basis: 'per_occupant',
  description: null,
  exceptions: [],
  periods: [{ validFrom: '2026-01-01', validTo: null, value: 2200 }],
}
const parking: UsageChargePeriods = {
  id: 'parking',
  kind: 'parking',
  basis: 'fixed',
  description: null,
  exceptions: [],
  periods: [{ validFrom: '2026-01-01', validTo: null, value: 1500 }],
}
const aino = {
  validFrom: '2025-03-01',
  validTo: null,
  occupants: [{ validFrom: '2025-03-01', validTo: null, value: 2 }],
}

function setup(
  charges: UsageChargePeriods[] = [water, parking],
  initial: { charge?: string; month?: string } = {
    charge: 'water',
    month: '2026-03',
  },
) {
  const user = userEvent.setup()
  const onDone = vi.fn(() => Promise.resolve())
  const onClose = vi.fn()
  render(
    <UsageChargeExceptionForm
      propertyId="flat"
      view={{
        charges,
        tenancies: [aino],
        today: '2026-11-24',
        ownershipStart: '2025-03-01',
      }}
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

describe('A one-off usage charge for a month', () => {
  test('A credited water month', async () => {
    set.mockResolvedValue({ ok: true })
    const { user, onDone } = setup()
    expect(screen.getByText('usually €44.00')).toBeVisible()
    expect(screen.getByText('2 × €22.00')).toBeVisible()
    await user.type(amount(), '10')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Difference from usual -€34.00',
    )
    await user.type(
      screen.getByRole('textbox', { name: 'Note (optional)' }),
      'Hyvitys',
    )
    await user.click(screen.getByRole('button', { name: 'Save one-off month' }))
    expect(set).toHaveBeenCalledWith({
      data: {
        propertyId: 'flat',
        usageChargeId: 'water',
        month: '2026-03',
        amount: '10',
        note: 'Hyvitys',
      },
    })
    expect(onDone).toHaveBeenCalledOnce()
  })

  test('the form says the amount is the whole month', () => {
    setup()
    expect(
      screen.getByText(
        'Enter the amount for the whole month, not per occupant, even for a usage charge per occupant.',
      ),
    ).toBeVisible()
  })

  test('a fixed charge shows no occupants', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Parking space' }))
    expect(screen.getByText('usually €15.00')).toBeVisible()
    expect(screen.queryByText(/×/)).toBeNull()
  })

  test('The computed amount is refused as a one-off', async () => {
    set.mockResolvedValue({ ok: false, reason: 'month_exception_same_amount' })
    const { user, onDone } = setup()
    await user.type(amount(), '44')
    await user.click(screen.getByRole('button', { name: 'Save one-off month' }))
    expect(
      await screen.findByText(
        "The amount is the same as the month's usual amount. Enter a different amount.",
      ),
    ).toBeVisible()
    expect(onDone).not.toHaveBeenCalled()
  })

  test('a month without an amount says so and can not be saved', () => {
    setup([water, parking], { charge: 'water', month: '2025-06' })
    expect(screen.getByText('This month has no amount.')).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Save one-off month' }),
    ).toBeDisabled()
  })
})

describe('Setting a month again replaces its one-off amount', () => {
  const withOneOff = {
    ...water,
    exceptions: [{ id: 'e1', month: '2026-03', amount: 1000, note: 'Hyvitys' }],
  }

  test('an existing one-off month is filled in, with the usual amount of the periods', () => {
    setup([withOneOff, parking])
    expect(amount()).toHaveValue('10.00')
    expect(
      screen.getByRole('textbox', { name: 'Note (optional)' }),
    ).toHaveValue('Hyvitys')
    expect(screen.getByText('usually €44.00')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Remove' })).toBeVisible()
  })
})

describe('Removing a one-off usage charge', () => {
  const withOneOff = {
    ...water,
    exceptions: [{ id: 'e1', month: '2026-03', amount: 1000, note: null }],
  }

  test('Removing a credited water month', async () => {
    remove.mockResolvedValue({ ok: true })
    const { user, onDone } = setup([withOneOff])
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(
      screen.getByText('March 2026: the amount goes back to €44.00.'),
    ).toBeVisible()
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Remove',
      }),
    )
    expect(remove).toHaveBeenCalledWith({
      data: { propertyId: 'flat', id: 'e1' },
    })
    expect(onDone).toHaveBeenCalledOnce()
  })
})

describe('Opened from the income and costs page', () => {
  test("the form shows the link to the charge's page it is given", () => {
    render(
      <UsageChargeExceptionForm
        propertyId="flat"
        view={{
          charges: [water],
          tenancies: [aino],
          today: '2026-11-24',
          ownershipStart: '2025-03-01',
        }}
        address="Kuusikuja 3 B 12"
        initial={{ charge: 'water', month: '2026-03' }}
        onDone={() => Promise.resolve()}
        onClose={vi.fn()}
        pageLink={<a href="/page">Open the page</a>}
      />,
    )
    expect(screen.getByRole('link', { name: 'Open the page' })).toBeVisible()
  })

  test('without it the form has no link', () => {
    render(
      <UsageChargeExceptionForm
        propertyId="flat"
        view={{
          charges: [water],
          tenancies: [aino],
          today: '2026-11-24',
          ownershipStart: '2025-03-01',
        }}
        address="Kuusikuja 3 B 12"
        initial={{ charge: 'water', month: '2026-03' }}
        onDone={() => Promise.resolve()}
        onClose={vi.fn()}
      />,
    )
    expect(screen.queryByRole('link')).toBeNull()
  })
})
