import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { withdrawOwnPurchase } from './functions'
import { WithdrawPage } from './WithdrawPage'

// jsdom's browser language is English.
vi.mock('#/lib/client-log', () => ({ clientLog: { error: vi.fn() } }))
vi.mock('./functions', () => ({ withdrawOwnPurchase: vi.fn() }))
const withdraw = vi.mocked(withdrawOwnPurchase)

const confirm = () =>
  userEvent.click(screen.getByRole('button', { name: 'Confirm withdrawal' }))

beforeEach(() => {
  withdraw.mockReset()
  render(
    <WithdrawPage
      subscription={{
        interval: 'year',
        amount: 4900,
        startedOn: '2027-01-10',
        renewsOn: '2028-01-10',
        endsOn: null,
        paymentFailed: false,
        canWithdraw: true,
      }}
      name="Annika"
      email="annika@example.com"
      onBack={vi.fn()}
    />,
  )
})

describe('Withdrawing from the purchase', () => {
  test('the notice carries the edited name', async () => {
    withdraw.mockResolvedValue({ ok: true, refunded: true })
    const name = screen.getByRole('textbox', { name: 'Your name' })
    await userEvent.clear(name)
    await userEvent.type(name, 'Annika Virtanen')

    await confirm()

    expect(withdraw).toHaveBeenCalledWith({ data: { name: 'Annika Virtanen' } })
    expect(await screen.findByRole('status')).toHaveTextContent(
      '€49.00 has been refunded',
    )
  })

  test('a refund that has not gone through is said to follow', async () => {
    withdraw.mockResolvedValue({ ok: true, refunded: false })

    await confirm()

    const status = await screen.findByRole('status')
    expect(status).toHaveTextContent('We will refund €49.00')
    expect(status).not.toHaveTextContent('has been refunded')
  })

  test('a closed withdrawal is told', async () => {
    withdraw.mockResolvedValue({ ok: false, reason: 'withdrawal_closed' })

    await confirm()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Withdrawing from the purchase is no longer possible',
    )
  })
})
