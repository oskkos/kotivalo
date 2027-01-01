// What `pnpm stripe:check` finds wrong in the settings read from Stripe
// (openspec: plus-subscription; design: open-plus-sales, decision 9). Pure:
// check.ts reads them.

/** The events the webhook endpoint subscribes to (README, "Payments"). */
export const WEBHOOK_EVENTS = [
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'refund.updated',
  'refund.failed',
] as const

export const WEBHOOK_URL = 'https://kotivalo.app/api/stripe/webhook'

export interface Account {
  charges_enabled?: boolean | null
  /** The public business details, which Stripe's own pages show. */
  business_profile?: {
    name?: string | null
    support_email?: string | null
    url?: string | null
  } | null
}

export interface Product {
  active: boolean
}

export interface PortalConfiguration {
  features: {
    subscription_cancel: { enabled: boolean; mode?: string | null }
    subscription_update: { enabled: boolean }
    payment_method_update: { enabled: boolean }
    invoice_history: { enabled: boolean }
  }
}

export interface WebhookEndpoint {
  url: string
  status: string
  enabled_events: string[]
}

/** What was read. One that could not be read is left out, not checked. */
export interface StripeSettings {
  account?: Account
  product?: Product
  /** The default configuration of the customer portal; null when none. */
  portal?: PortalConfiguration | null
  webhookEndpoints?: WebhookEndpoint[]
}

function accountProblems(account: Account): string[] {
  const problems: string[] = []
  if (!account.charges_enabled) {
    problems.push('Account: charges are not enabled')
  }
  const profile = account.business_profile
  if (!profile?.name) {
    problems.push('Account: the public business name is missing')
  }
  if (!profile?.support_email) {
    problems.push('Account: the public support email is missing')
  }
  if (!profile?.url) {
    problems.push('Account: the public website is missing')
  }
  return problems
}

function portalProblems(portal: PortalConfiguration | null): string[] {
  if (portal === null) {
    return ['Portal: no default configuration; save the portal settings once']
  }
  const { features } = portal
  const problems: string[] = []
  if (!features.subscription_cancel.enabled) {
    problems.push('Portal: customers cannot cancel a subscription')
  } else if (features.subscription_cancel.mode !== 'at_period_end') {
    problems.push(
      'Portal: a cancelled subscription ends at once, not at the end of the period',
    )
  }
  if (features.subscription_update.enabled) {
    problems.push('Portal: customers can switch plans')
  }
  if (!features.payment_method_update.enabled) {
    problems.push('Portal: customers cannot update the payment method')
  }
  if (!features.invoice_history.enabled) {
    problems.push('Portal: customers cannot see their invoices')
  }
  return problems
}

function webhookProblems(endpoints: WebhookEndpoint[]): string[] {
  const endpoint = endpoints.find(({ url }) => url === WEBHOOK_URL)
  if (!endpoint) {
    return [`Webhook: no endpoint at ${WEBHOOK_URL}`]
  }
  const problems: string[] = []
  if (endpoint.status !== 'enabled') {
    problems.push('Webhook: the endpoint is disabled')
  }
  const events = endpoint.enabled_events
  for (const event of WEBHOOK_EVENTS) {
    if (!events.includes('*') && !events.includes(event)) {
      problems.push(`Webhook: the event ${event} is not sent`)
    }
  }
  return problems
}

/**
 * Every problem in what was read. The webhook is checked only in live mode:
 * Stripe cannot reach staging, so the sandbox has none.
 */
export function settingsProblems(
  { account, product, portal, webhookEndpoints }: StripeSettings,
  { live }: { live: boolean },
): string[] {
  return [
    ...(account ? accountProblems(account) : []),
    ...(product && !product.active ? ['Product: it is not active'] : []),
    ...(portal === undefined ? [] : portalProblems(portal)),
    ...(live && webhookEndpoints ? webhookProblems(webhookEndpoints) : []),
  ]
}
