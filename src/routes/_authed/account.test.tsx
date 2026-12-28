import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { refreshOwnSubscription } from '#/features/plus-subscription/functions'
import { Route } from './account'

// jsdom's browser language is English.
vi.mock('#/features/authentication/functions', () => ({}))
vi.mock('#/features/staging/functions', () => ({
  getDeployment: () => Promise.resolve({ environment: 'local', build: '' }),
}))
vi.mock('#/features/plus/functions', () => ({
  getPlanStatus: () =>
    Promise.resolve({
      hasPlus: true,
      counted: 1,
      limit: 1,
      usedBytes: 0,
      limitBytes: 1,
    }),
}))
vi.mock('#/features/reminders/functions', () => ({
  getReminderSettings: () => Promise.resolve({}),
}))
vi.mock('#/features/plus-subscription/functions', () => ({
  getOwnSubscription: () =>
    Promise.resolve({
      forSale: true,
      hasPlus: true,
      confirming: false,
      subscription: {
        interval: 'year',
        amount: 4900,
        startedOn: '2027-01-10',
        renewsOn: '2028-01-10',
        endsOn: null,
        paymentFailed: false,
        canWithdraw: false,
      },
    }),
  refreshOwnSubscription: vi.fn(),
}))
// The card is what this tests; the rest of the page has its own tests.
vi.mock('#/features/account/AccountPage', () => ({
  AccountPage: ({ plusCard }: { plusCard: ReactNode }) => plusCard,
}))
vi.mock('#/components/NavigationNotice', () => ({
  NavigationNotice: () => null,
}))

/** Opens the account page as the way back from the management page does. */
async function returnFromManagement() {
  const root = createRootRoute()
  const authed = createRoute({
    getParentRoute: () => root,
    id: '_authed',
    beforeLoad: () => ({ user: { name: 'Annika' } }),
  })
  const account = Route.update({
    id: '/account',
    path: '/account',
    getParentRoute: () => authed,
  } as never)
  const router = createRouter({
    routeTree: root.addChildren([authed.addChildren([account])]),
    history: createMemoryHistory({
      initialEntries: ['/account?subscription=updated'],
    }),
  })
  render(<RouterProvider router={router as never} />)
  await screen.findByText(/Renews on/)
  return router
}

beforeEach(() => {
  vi.mocked(refreshOwnSubscription).mockReset()
})

describe('Managing the subscription', () => {
  test("The state can't be read after returning", async () => {
    vi.mocked(refreshOwnSubscription).mockResolvedValue({
      ok: false,
      reason: 'payment_unavailable',
    })

    const router = await returnFromManagement()

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Changes you made in the payment service are in effect',
    )
    // Reloading the page reads the state again.
    expect(router.state.location.search).toEqual({ subscription: 'updated' })
  })

  test('returning drops the parameter once the state is read', async () => {
    vi.mocked(refreshOwnSubscription).mockResolvedValue({ ok: true })

    const router = await returnFromManagement()

    expect(router.state.location.search).toEqual({})
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
