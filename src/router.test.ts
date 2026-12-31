import { describe, expect, test, vi } from 'vitest'
import { getRouter } from './router'

// Server functions need the build's server/client split, which plain Vitest
// doesn't do; the route tree only needs them to exist.
vi.mock('#/features/authentication/functions', () => ({}))
vi.mock('#/features/properties/functions', () => ({}))
vi.mock('#/features/sharing/functions', () => ({}))
vi.mock('#/features/ownership/functions', () => ({}))
vi.mock('#/features/account/functions', () => ({}))
vi.mock('#/features/recurring-amounts/functions', () => ({}))
vi.mock('#/features/transactions/functions', () => ({}))
vi.mock('#/features/receipt-reading/functions', () => ({}))
vi.mock('#/features/charge-invoice-reading/functions', () => ({}))
vi.mock('#/features/documents/functions', () => ({}))
vi.mock('#/features/building-info/functions', () => ({}))
vi.mock('#/features/tenancies/functions', () => ({}))
vi.mock('#/features/rent-payments/functions', () => ({}))
vi.mock('#/features/usage-charges/functions', () => ({}))
vi.mock('#/features/year-summary/functions', () => ({}))
vi.mock('#/features/statistics/functions', () => ({}))
vi.mock('#/features/deposits/functions', () => ({}))
vi.mock('#/features/data-export/functions', () => ({}))
vi.mock('#/features/privacy/functions', () => ({}))
vi.mock('#/features/plus/functions', () => ({}))
vi.mock('#/features/attention/functions', () => ({}))
vi.mock('#/features/plus-subscription/functions', () => ({}))
vi.mock('#/features/reminders/functions', () => ({}))
vi.mock('#/features/change-history/functions', () => ({}))
vi.mock('#/features/change-notifications/functions', () => ({}))
vi.mock('#/features/rent-invoices/functions', () => ({}))
vi.mock('#/features/ledger/functions', () => ({}))
vi.mock('#/features/staging/functions', () => ({}))
vi.mock('#/features/tax-help/functions', () => ({}))
vi.mock('#/features/rent-increases/functions', () => ({}))
vi.mock('#/features/whats-new/functions', () => ({}))

describe('Router', () => {
  test('registers the year summary behind the signed-in layout', () => {
    const { routesById } = getRouter()
    expect(routesById).toHaveProperty('/_authed/year-summary/')
    expect(routesById).toHaveProperty('/_authed/year-summary/$propertyId')
  })

  test('registers the tax help page behind the signed-in layout', () => {
    expect(getRouter().routesById).toHaveProperty('/_authed/year-summary/ask')
  })

  test('registers the statistics page behind the signed-in layout', () => {
    expect(getRouter().routesById).toHaveProperty('/_authed/statistics')
  })

  test('registers the home and sign-in pages', () => {
    const { routesByPath } = getRouter()
    expect(routesByPath).toHaveProperty('/')
    expect(routesByPath).toHaveProperty('/sign-in')
  })

  test('registers the usage charge pages behind the signed-in layout', () => {
    const { routesById } = getRouter()
    expect(routesById).toHaveProperty(
      '/_authed/properties/$propertyId/usage-charges/',
    )
    expect(routesById).toHaveProperty(
      '/_authed/properties/$propertyId/usage-charges/months',
    )
    expect(routesById).toHaveProperty(
      '/_authed/properties/$propertyId/tenancy/$tenancyId/fees/new',
    )
  })

  test('registers the change history page behind the signed-in layout', () => {
    expect(getRouter().routesById).toHaveProperty(
      '/_authed/properties/$propertyId/changes',
    )
  })

  test('registers the home page as a root route that makes the signed-in checks itself', () => {
    const { routesById } = getRouter()
    expect(routesById).toHaveProperty('/')
    expect(routesById).not.toHaveProperty('/_authed/')
  })

  test('registers the new and edit flat pages behind the signed-in layout', () => {
    const { routesById } = getRouter()
    expect(routesById).toHaveProperty('/_authed/properties/new')
    expect(routesById).toHaveProperty('/_authed/properties/$propertyId/edit')
  })

  test('registers the account page behind the signed-in layout', () => {
    expect(getRouter().routesById).toHaveProperty('/_authed/account')
  })

  test('registers the flat details page behind the signed-in layout', () => {
    expect(getRouter().routesById).toHaveProperty(
      '/_authed/properties/$propertyId/',
    )
  })

  test('registers the rent payments page behind the signed-in layout', () => {
    expect(getRouter().routesById).toHaveProperty(
      '/_authed/properties/$propertyId/rent/',
    )
  })

  test("registers a month's rent payments page behind the signed-in layout", () => {
    expect(getRouter().routesById).toHaveProperty(
      '/_authed/properties/$propertyId/rent/$tenancyId/$month',
    )
  })

  test('registers the rent and charges page behind the signed-in layout', () => {
    expect(getRouter().routesById).toHaveProperty(
      '/_authed/properties/$propertyId/amounts/',
    )
  })
})
