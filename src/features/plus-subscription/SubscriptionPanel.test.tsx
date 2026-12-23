import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { describe, expect, test, vi } from 'vitest'
import { openSubscriptionEnding, openSubscriptionManagement } from './functions'
import { SubscriptionPanel } from './SubscriptionPanel'
import type { SubscriptionView } from './subscription.server'

// jsdom's browser language is English.
vi.mock('#/lib/client-log', () => ({ clientLog: { error: vi.fn() } }))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}))
vi.mock('./functions', () => ({
  openSubscriptionEnding: vi.fn(),
  openSubscriptionManagement: vi.fn(),
}))

const subscription: SubscriptionView = {
  interval: 'year',
  amount: 4900,
  startedOn: '2027-01-10',
  renewsOn: '2028-01-10',
  endsOn: null,
  paymentFailed: false,
  canWithdraw: false,
}

const show = (changes: Partial<SubscriptionView> = {}) =>
  render(<SubscriptionPanel subscription={{ ...subscription, ...changes }} />)

describe('Managing the subscription', () => {
  test('The card shows the renewal date', () => {
    const { container } = show()

    expect(container).toHaveTextContent('€49.00 a year')
    expect(container).toHaveTextContent('Renews on 10/01/2028')
  })

  test('a planned end replaces the renewal', () => {
    const { container } = show({ endsOn: '2028-01-10' })

    expect(container).toHaveTextContent('The subscription ends on 10/01/2028')
    expect(container).not.toHaveTextContent('Renews')
    expect(
      screen.queryByRole('button', { name: 'End subscription' }),
    ).toBeNull()
  })

  test('the price is the one that was bought, not the current one', () => {
    const { container } = show({ interval: 'month', amount: 390 })

    expect(container).toHaveTextContent('€3.90 a month')
  })

  test('a failure to open the management page is told', async () => {
    vi.mocked(openSubscriptionManagement).mockResolvedValue({
      ok: false,
      reason: 'payment_unavailable',
    })
    show({ paymentFailed: true })

    await userEvent.click(
      screen.getByRole('button', { name: 'Manage subscription' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The payment service is not responding',
    )
    expect(
      screen.getByRole('button', { name: 'Manage subscription' }),
    ).toBeEnabled()
  })
})

describe('Managing the subscription: ending', () => {
  test('a failure to open the ending is told', async () => {
    vi.mocked(openSubscriptionEnding).mockResolvedValue({
      ok: false,
      reason: 'payment_unavailable',
    })
    show()

    await userEvent.click(
      screen.getByRole('button', { name: 'End subscription' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The payment service is not responding',
    )
    expect(
      screen.getByRole('button', { name: 'End subscription' }),
    ).toBeEnabled()
  })
})

describe('Withdrawing from the purchase', () => {
  test('the link shows while the withdrawal is open', () => {
    show({ canWithdraw: true })

    expect(
      screen.getByRole('link', { name: 'Withdraw from the purchase' }),
    ).toHaveAttribute('href', '/plus/withdraw')
  })

  test('the link is gone when the withdrawal has closed', () => {
    show()

    expect(screen.queryByRole('link')).toBeNull()
  })
})
