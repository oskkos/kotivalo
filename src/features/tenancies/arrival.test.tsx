import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { useArrival } from './arrival'

function Probe() {
  const { chargesNext, leaseNotSaved } = useArrival()
  return (
    <p>
      {String(chargesNext)} {leaseNotSaved ?? 'none'}
    </p>
  )
}

/** The Tenancy page opened with a history state, in a router of its own. */
function open(history: ReturnType<typeof createMemoryHistory>) {
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: '/',
    component: Probe,
  })
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history,
  })
  return render(<RouterProvider router={router} />)
}

describe('Attaching the lease on the new tenant form', () => {
  test('The notice of a lease not saved is shown once', async () => {
    const history = createMemoryHistory({ initialEntries: ['/'] })
    history.replace('/', {
      tenantAdded: true,
      leaseNotSaved: 'storage_quota_full',
    })
    const first = open(history)
    expect(await screen.findByText('true storage_quota_full')).toBeVisible()
    // The state is cleared from the history entry, as a reload finds it.
    await waitFor(() => {
      expect(history.location.state).not.toMatchObject({ tenantAdded: true })
    })
    first.unmount()
    open(history)
    expect(await screen.findByText('false none')).toBeVisible()
  })

  test('A reason the app does not know is read as an unexpected one', async () => {
    const history = createMemoryHistory({ initialEntries: ['/'] })
    history.replace('/', { tenantAdded: true, leaseNotSaved: 'made_up' })
    open(history)
    expect(await screen.findByText('true unexpected')).toBeVisible()
  })

  test('Arriving without saving a tenant shows nothing', async () => {
    open(createMemoryHistory({ initialEntries: ['/'] }))
    expect(await screen.findByText('false none')).toBeVisible()
  })
})
