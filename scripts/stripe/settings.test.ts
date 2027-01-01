import { describe, expect, it } from 'vitest'
import {
  WEBHOOK_EVENTS,
  WEBHOOK_URL,
  settingsProblems,
  type PortalConfiguration,
  type StripeSettings,
} from './settings.ts'

const features: PortalConfiguration['features'] = {
  subscription_cancel: { enabled: true, mode: 'at_period_end' },
  subscription_update: { enabled: false },
  payment_method_update: { enabled: true },
  invoice_history: { enabled: true },
}

const right: Required<StripeSettings> = {
  account: {
    charges_enabled: true,
    business_profile: {
      name: 'Kotivalo',
      support_email: 'tuki@kotivalo.app',
      url: 'https://kotivalo.app',
    },
  },
  product: { active: true },
  portal: { features },
  webhookEndpoints: [
    {
      url: WEBHOOK_URL,
      status: 'enabled',
      enabled_events: [...WEBHOOK_EVENTS],
    },
  ],
}

const live = (settings: StripeSettings) =>
  settingsProblems(settings, { live: true })

const portal = (changed: Partial<PortalConfiguration['features']>) =>
  live({ ...right, portal: { features: { ...features, ...changed } } })

describe('settingsProblems', () => {
  it('finds nothing wrong in settings that are right', () => {
    expect(live(right)).toEqual([])
  })

  it('names a missing refund event', () => {
    const webhookEndpoints = [
      {
        url: WEBHOOK_URL,
        status: 'enabled',
        enabled_events: WEBHOOK_EVENTS.filter(
          (event) => event !== 'refund.failed',
        ),
      },
    ]

    expect(live({ ...right, webhookEndpoints })).toEqual([
      'Webhook: the event refund.failed is not sent',
    ])
  })

  it('names a portal that ends a subscription at once', () => {
    expect(
      portal({ subscription_cancel: { enabled: true, mode: 'immediately' } }),
    ).toEqual([
      'Portal: a cancelled subscription ends at once, not at the end of the period',
    ])
  })

  it('names a portal that lets plans be switched', () => {
    expect(portal({ subscription_update: { enabled: true } })).toEqual([
      'Portal: customers can switch plans',
    ])
  })

  it('names an inactive product', () => {
    expect(live({ ...right, product: { active: false } })).toEqual([
      'Product: it is not active',
    ])
  })

  it('names an account without charges', () => {
    const account = { ...right.account, charges_enabled: false }

    expect(live({ ...right, account })).toEqual([
      'Account: charges are not enabled',
    ])
  })

  it('names a missing portal configuration and a missing endpoint', () => {
    expect(live({ ...right, portal: null, webhookEndpoints: [] })).toEqual([
      'Portal: no default configuration; save the portal settings once',
      `Webhook: no endpoint at ${WEBHOOK_URL}`,
    ])
  })

  it('does not ask a sandbox for a webhook endpoint', () => {
    expect(
      settingsProblems({ ...right, webhookEndpoints: [] }, { live: false }),
    ).toEqual([])
  })

  it('leaves out what could not be read', () => {
    expect(live({})).toEqual([])
  })
})
