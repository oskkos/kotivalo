import { describe, expect, test } from 'vitest'
import { BillingError } from '#/server/billing/billing'
import { signEvent } from '#/server/billing/signature'
import {
  createBilling,
  plusSalesOpen,
  createStripeBilling,
  STRIPE_API_VERSION,
  type PaymentsEnv,
} from './billing.server'

interface Call {
  method: string
  url: URL
  headers: Headers
  body: URLSearchParams
}

/** A `fetch` that answers from a list, in order, and records what it got. */
function scriptedFetch(...answers: (Response | Error)[]) {
  const calls: Call[] = []
  const remaining = [...answers]
  const doFetch = (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({
      method: init?.method ?? 'GET',
      url: new URL(input instanceof Request ? input.url : input),
      headers: new Headers(init?.headers),
      body: new URLSearchParams(
        typeof init?.body === 'string' ? init.body : undefined,
      ),
    })
    const answer = remaining.shift()
    if (answer === undefined) {
      throw new Error('Unexpected request')
    }
    return answer instanceof Error
      ? Promise.reject(answer)
      : Promise.resolve(answer)
  }
  return { calls, fetch: doFetch }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

const stripeError = (code: string, status = 400) =>
  json({ error: { code, type: 'invalid_request_error' } }, status)

const now = new Date(Date.UTC(2027, 0, 10, 12, 0, 0))
const seconds = now.getTime() / 1000

function billingWith(...answers: (Response | Error)[]) {
  const script = scriptedFetch(...answers)
  const billing = createStripeBilling({
    secretKey: 'sk_test_fixture',
    productId: 'prod_kotivalo',
    webhookSecret: 'whsec_fixture',
    fetch: script.fetch,
    now: () => now,
  })
  return { billing, calls: script.calls }
}

const stripeSubscription = (overrides: Record<string, unknown> = {}) => ({
  id: 'sub_1',
  object: 'subscription',
  status: 'active',
  start_date: seconds,
  cancel_at: null,
  cancel_at_period_end: false,
  items: {
    object: 'list',
    data: [
      {
        current_period_end: seconds + 365 * 86400,
        price: { unit_amount: 4900, recurring: { interval: 'year' } },
      },
    ],
  },
  ...overrides,
})

const oldSession = { id: 'cs_old', created: seconds - 60 }
const newSession = {
  id: 'cs_new',
  created: seconds,
  url: 'https://checkout.stripe.com/c/pay/cs_new',
}

describe('createStripeBilling requests', () => {
  test('creates a customer with an idempotency key of its own', async () => {
    const { billing, calls } = billingWith(json({ id: 'cus_1' }))

    const created = await billing.createCustomer({
      userId: 'user-1',
      email: 'annika@example.com',
      locale: 'fi',
    })

    expect(created).toEqual({ customerId: 'cus_1' })
    const [call] = calls
    expect(call.method).toBe('POST')
    expect(call.url.pathname).toBe('/v1/customers')
    expect(call.headers.get('Authorization')).toBe('Bearer sk_test_fixture')
    expect(call.headers.get('Stripe-Version')).toBe(STRIPE_API_VERSION)
    expect(call.headers.get('Idempotency-Key')).toBe('customer-user-1')
    expect(call.body.get('email')).toBe('annika@example.com')
    expect(call.body.get('metadata[user_id]')).toBe('user-1')
  })

  test('updates the address of a customer', async () => {
    const { billing, calls } = billingWith(json({ id: 'cus_1' }))

    await billing.updateCustomerEmail('cus_1', 'annika.uusi@example.com')

    expect(calls[0].url.pathname).toBe('/v1/customers/cus_1')
    expect(calls[0].body.get('email')).toBe('annika.uusi@example.com')
  })

  test('a refused request is named by its id in Stripe, not by its message', async () => {
    const { billing } = billingWith(
      new Response(
        JSON.stringify({
          error: { type: 'invalid_request_error', message: 'About Annika' },
        }),
        { status: 400, headers: { 'request-id': 'req_1' } },
      ),
    )

    await expect(billing.subscriptions('cus_1')).rejects.toMatchObject({
      failure: 'rejected',
      message: 'Stripe responded 400 (req_1)',
    })
  })

  test('opens a payment page for the price on the server, then closes the earlier ones', async () => {
    const { billing, calls } = billingWith(
      json(newSession),
      json({ data: [newSession, oldSession] }),
      json({ id: 'cs_old' }),
    )

    const page = await billing.openCheckout({
      customerId: 'cus_1',
      interval: 'year',
      locale: 'fi',
      successUrl: 'https://kotivalo.app/plus/ready',
      cancelUrl: 'https://kotivalo.app/plus',
      submitMessage: 'Uusiutuu vuosittain.',
    })

    expect(page.url).toBe('https://checkout.stripe.com/c/pay/cs_new')
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      'POST /v1/checkout/sessions',
      'GET /v1/checkout/sessions',
      'POST /v1/checkout/sessions/cs_old/expire',
    ])
    expect(calls[1].url.searchParams.get('customer')).toBe('cus_1')
    expect(calls[1].url.searchParams.get('status')).toBe('open')
    const body = calls[0].body
    expect(body.get('mode')).toBe('subscription')
    expect(body.get('customer')).toBe('cus_1')
    expect(body.get('locale')).toBe('fi')
    // Stripe answers 400 to `pay` in subscription mode.
    expect(body.has('submit_type')).toBe(false)
    expect(body.get('custom_text[submit][message]')).toBe(
      'Uusiutuu vuosittain.',
    )
    expect(body.get('line_items[0][price_data][unit_amount]')).toBe('4900')
    expect(body.get('line_items[0][price_data][currency]')).toBe('eur')
    expect(body.get('line_items[0][price_data][product]')).toBe('prod_kotivalo')
    expect(body.get('line_items[0][price_data][recurring][interval]')).toBe(
      'year',
    )
  })

  test('two starts at the same time leave one open payment page', async () => {
    // Stripe's sessions, as its API lists, creates and expires them.
    const sessions: { id: string; created: number; status: string }[] = []
    const stripe = (input: RequestInfo | URL, init?: RequestInit) => {
      const { pathname } = new URL(input instanceof Request ? input.url : input)
      const expired = /sessions\/(.+)\/expire$/.exec(pathname)?.[1]
      if (expired !== undefined) {
        const session = sessions.find(({ id }) => id === expired)
        if (session?.status !== 'open') {
          return Promise.resolve(stripeError('resource_invalid'))
        }
        session.status = 'expired'
        return Promise.resolve(json(session))
      }
      if (init?.method === 'POST') {
        const id = `cs_${String(sessions.length + 1)}`
        const session = { id, created: seconds, status: 'open' }
        sessions.push(session)
        return Promise.resolve(
          json({ ...session, url: `https://checkout.stripe.com/c/pay/${id}` }),
        )
      }
      return Promise.resolve(
        json({ data: sessions.filter(({ status }) => status === 'open') }),
      )
    }
    const billing = createStripeBilling({
      secretKey: 'sk_test_fixture',
      productId: 'prod_kotivalo',
      fetch: stripe,
    })
    const start = () =>
      billing.openCheckout({
        customerId: 'cus_1',
        interval: 'year',
        locale: 'fi',
        successUrl: 'https://kotivalo.app/plus/ready',
        cancelUrl: 'https://kotivalo.app/plus',
      })

    await Promise.all([start(), start()])

    expect(sessions).toHaveLength(2)
    expect(sessions.filter(({ status }) => status === 'open')).toHaveLength(1)
  })

  test('closes the open payment pages, also one paid in the meantime', async () => {
    const { billing, calls } = billingWith(
      json({
        data: [
          { id: 'cs_paid', created: seconds },
          { id: 'cs_open', created: seconds },
        ],
      }),
      stripeError('resource_missing'),
      json({ id: 'cs_open' }),
    )

    await billing.closeCheckouts('cus_1')

    expect(calls.map((call) => call.url.pathname)).toEqual([
      '/v1/checkout/sessions',
      '/v1/checkout/sessions/cs_paid/expire',
      '/v1/checkout/sessions/cs_open/expire',
    ])
  })

  test('charges the monthly price for the month', async () => {
    const { billing, calls } = billingWith(
      json(newSession),
      json({ data: [newSession] }),
    )

    await billing.openCheckout({
      customerId: 'cus_1',
      interval: 'month',
      locale: 'sv',
      successUrl: 'https://kotivalo.app/plus/ready',
      cancelUrl: 'https://kotivalo.app/plus',
    })

    expect(calls[0].body.get('line_items[0][price_data][unit_amount]')).toBe(
      '490',
    )
    expect(calls[0].body.has('custom_text[submit][message]')).toBe(false)
  })

  test('goes on when an open payment page has already closed', async () => {
    const { billing } = billingWith(
      json(newSession),
      json({ data: [newSession, oldSession] }),
      stripeError('resource_invalid'),
    )

    const page = await billing.openCheckout({
      customerId: 'cus_1',
      interval: 'year',
      locale: 'en',
      successUrl: 'https://kotivalo.app/plus/ready',
      cancelUrl: 'https://kotivalo.app/plus',
    })

    expect(page.url).toBe('https://checkout.stripe.com/c/pay/cs_new')
  })

  test('opens the management page', async () => {
    const { billing, calls } = billingWith(
      json({ url: 'https://billing.stripe.com/p/session/x' }),
    )

    const page = await billing.openPortal({
      customerId: 'cus_1',
      locale: 'en',
      returnUrl: 'https://kotivalo.app/account?subscription=updated',
    })

    expect(page.url).toBe('https://billing.stripe.com/p/session/x')
    expect(calls[0].url.pathname).toBe('/v1/billing_portal/sessions')
    expect(calls[0].body.get('return_url')).toBe(
      'https://kotivalo.app/account?subscription=updated',
    )
    expect(calls[0].body.has('flow_data[type]')).toBe(false)
  })

  test('opens only the ending of a subscription, which returns by itself', async () => {
    const { billing, calls } = billingWith(
      json({ url: 'https://billing.stripe.com/p/session/x/flow' }),
    )

    await billing.openPortal({
      customerId: 'cus_1',
      locale: 'fi',
      returnUrl: 'https://kotivalo.app/account?subscription=updated',
      endSubscriptionId: 'sub_1',
    })

    expect(Object.fromEntries(calls[0].body)).toEqual({
      customer: 'cus_1',
      locale: 'fi',
      return_url: 'https://kotivalo.app/account?subscription=updated',
      'flow_data[type]': 'subscription_cancel',
      'flow_data[subscription_cancel][subscription]': 'sub_1',
      'flow_data[after_completion][type]': 'redirect',
      'flow_data[after_completion][redirect][return_url]':
        'https://kotivalo.app/account?subscription=updated',
    })
  })

  test('reads every subscription of a customer', async () => {
    const { billing, calls } = billingWith(
      json({
        data: [
          stripeSubscription(),
          stripeSubscription({
            id: 'sub_2',
            status: 'past_due',
            cancel_at: seconds + 100,
          }),
        ],
      }),
    )

    const subscriptions = await billing.subscriptions('cus_1')

    expect(calls[0].url.searchParams.get('customer')).toBe('cus_1')
    expect(calls[0].url.searchParams.get('status')).toBe('all')
    expect(subscriptions).toEqual([
      {
        id: 'sub_1',
        status: 'active',
        interval: 'year',
        amount: 4900,
        startedAt: now,
        periodEnd: new Date((seconds + 365 * 86400) * 1000),
        endsAt: null,
      },
      expect.objectContaining({
        id: 'sub_2',
        status: 'past_due',
        endsAt: new Date((seconds + 100) * 1000),
      }),
    ])
  })

  test('reads a planned end from the older flag too', async () => {
    const { billing } = billingWith(
      json({ data: [stripeSubscription({ cancel_at_period_end: true })] }),
    )

    const [subscription] = await billing.subscriptions('cus_1')

    expect(subscription.endsAt).toEqual(subscription.periodEnd)
  })

  test('a subscription ended at once has the time it ended', async () => {
    const { billing } = billingWith(
      json({
        data: [
          stripeSubscription({
            status: 'canceled',
            cancel_at: null,
            ended_at: seconds + 2 * 86400,
          }),
          // Planned to end later, then ended at once.
          stripeSubscription({
            id: 'sub_2',
            status: 'canceled',
            cancel_at: seconds + 365 * 86400,
            ended_at: seconds + 2 * 86400,
          }),
        ],
      }),
    )

    const subscriptions = await billing.subscriptions('cus_1')

    const ended = new Date((seconds + 2 * 86400) * 1000)
    expect(subscriptions.map(({ endsAt }) => endsAt)).toEqual([ended, ended])
  })

  test('gives no Plus for a status it does not know', async () => {
    const { billing } = billingWith(
      json({ data: [stripeSubscription({ status: 'something_new' })] }),
    )

    const [subscription] = await billing.subscriptions('cus_1')

    expect(subscription.status).toBe('incomplete')
  })

  test('leaves out a subscription it cannot use', async () => {
    const { billing } = billingWith(
      json({
        data: [
          stripeSubscription({
            items: {
              data: [
                {
                  current_period_end: seconds,
                  price: { unit_amount: 100, recurring: { interval: 'week' } },
                },
              ],
            },
          }),
        ],
      }),
    )

    expect(await billing.subscriptions('cus_1')).toEqual([])
  })

  test('refunds what was paid for the subscription and ends it', async () => {
    const { billing, calls } = billingWith(
      json({ data: [{ id: 'in_1' }] }),
      json({
        data: [{ payment: { type: 'payment_intent', payment_intent: 'pi_1' } }],
      }),
      json({ id: 're_1', status: 'succeeded' }),
      json(stripeSubscription()),
      json(stripeSubscription({ status: 'canceled' })),
    )

    await billing.refundAndEnd('sub_1')

    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      'GET /v1/invoices',
      'GET /v1/invoice_payments',
      'POST /v1/refunds',
      'GET /v1/subscriptions/sub_1',
      'DELETE /v1/subscriptions/sub_1',
    ])
    expect(calls[0].url.searchParams.get('subscription')).toBe('sub_1')
    expect(calls[2].body.get('payment_intent')).toBe('pi_1')
    expect(calls[2].body.get('metadata[subscription_id]')).toBe('sub_1')
    expect(calls[2].headers.get('Idempotency-Key')).toBe('withdraw-sub_1-pi_1')
    expect(calls[4].body.get('prorate')).toBe('false')
  })

  test('counts a refund that was made already as done', async () => {
    const { billing } = billingWith(
      json({ data: [{ id: 'in_1' }] }),
      json({
        data: [{ payment: { type: 'payment_intent', payment_intent: 'pi_1' } }],
      }),
      stripeError('charge_already_refunded'),
      json(stripeSubscription({ status: 'canceled' })),
    )

    await expect(billing.refundAndEnd('sub_1')).resolves.toBeUndefined()
  })

  test.each([
    ['no paid invoice', [json({ data: [] })]],
    ['no payment', [json({ data: [{ id: 'in_1' }] }), json({ data: [] })]],
    [
      'a payment of another type',
      [
        json({ data: [{ id: 'in_1' }] }),
        json({
          data: [
            { payment: { type: 'payment_intent', payment_intent: 'pi_1' } },
            { payment: { type: 'charge', charge: 'ch_1' } },
          ],
        }),
      ],
    ],
  ])('fails and ends nothing when it finds %s', async (_, answers) => {
    const { billing, calls } = billingWith(...answers)

    await expect(billing.refundAndEnd('sub_1')).rejects.toMatchObject({
      name: 'StripeError',
      failure: 'rejected',
    })
    expect(calls.every((call) => call.method === 'GET')).toBe(true)
  })

  test.each(['failed', 'canceled'])(
    'fails and ends nothing when the refund is %s',
    async (status) => {
      const { billing, calls } = billingWith(
        json({ data: [{ id: 'in_1' }] }),
        json({
          data: [
            { payment: { type: 'payment_intent', payment_intent: 'pi_1' } },
          ],
        }),
        json({ id: 're_1', status }),
      )

      await expect(billing.refundAndEnd('sub_1')).rejects.toMatchObject({
        name: 'StripeError',
        failure: 'rejected',
      })
      expect(calls.some((call) => call.method === 'DELETE')).toBe(false)
    },
  )

  test('reads a refund by its id, with the purchase it was made for', async () => {
    const { billing, calls } = billingWith(
      json({
        id: 're_1',
        status: 'failed',
        metadata: { subscription_id: 'sub_1' },
      }),
    )

    expect(await billing.refund('re_1')).toEqual({
      status: 'failed',
      subscriptionId: 'sub_1',
    })
    expect(calls[0].method).toBe('GET')
    expect(calls[0].url.pathname).toBe('/v1/refunds/re_1')
  })

  test('a refund made by hand names no purchase', async () => {
    const { billing } = billingWith(json({ status: 'failed', metadata: {} }))

    expect(await billing.refund('re_1')).toEqual({
      status: 'failed',
      subscriptionId: undefined,
    })
  })

  test('ending a subscription that has ended asks for nothing more', async () => {
    const { billing, calls } = billingWith(
      json(stripeSubscription({ status: 'canceled' })),
    )

    await billing.endNow('sub_1')

    expect(calls).toHaveLength(1)
  })

  test('does not end the refund when the refund fails', async () => {
    const { billing, calls } = billingWith(
      json({ data: [{ id: 'in_1' }] }),
      json({
        data: [{ payment: { type: 'payment_intent', payment_intent: 'pi_1' } }],
      }),
      stripeError('refund_failed', 500),
    )

    await expect(billing.refundAndEnd('sub_1')).rejects.toMatchObject({
      failure: 'unavailable',
    })
    expect(calls.some((call) => call.method === 'DELETE')).toBe(false)
  })
})

describe('createStripeBilling failures', () => {
  test.each([
    [400, 'rejected'],
    [404, 'rejected'],
    [401, 'unauthorized'],
    [403, 'unauthorized'],
    [429, 'rate_limited'],
    [500, 'unavailable'],
    [503, 'unavailable'],
  ] as const)('answer %i is %s', async (status, failure) => {
    const { billing } = billingWith(stripeError('some_code', status))

    await expect(billing.subscriptions('cus_1')).rejects.toMatchObject({
      name: 'StripeError',
      failure,
    })
  })

  test('a connection failure is unavailable', async () => {
    const { billing } = billingWith(new TypeError('fetch failed'))

    await expect(billing.subscriptions('cus_1')).rejects.toMatchObject({
      failure: 'unavailable',
    })
  })

  test('an answer that is not what was asked for is rejected', async () => {
    const { billing } = billingWith(json({ data: [{ nothing: true }] }))

    await expect(billing.subscriptions('cus_1')).rejects.toBeInstanceOf(
      BillingError,
    )
  })

  test('an error never carries the key or the request', async () => {
    const { billing } = billingWith(stripeError('card_declined', 402))

    const failure = billing
      .createCustomer({
        userId: 'u',
        email: 'annika@example.com',
        locale: 'fi',
      })
      .then(() => 'no error' as const)
      .catch((caught: unknown) => (caught as Error).message)

    const message = await failure
    expect(message).toContain('402')
    expect(message).not.toContain('sk_test_fixture')
    expect(message).not.toContain('annika@example.com')
  })
})

describe('createStripeBilling events', () => {
  const event = (object: unknown) =>
    JSON.stringify({ id: 'evt_1', data: { object } })

  async function check(body: string, secret = 'whsec_fixture') {
    const { billing } = billingWith()
    return billing.subjectOfEvent(body, await signEvent(body, secret, seconds))
  }

  test('names the customer of a subscription event', async () => {
    expect(
      await check(event({ object: 'subscription', customer: 'cus_1' })),
    ).toEqual({ ok: true, subject: { kind: 'customer', customerId: 'cus_1' } })
  })

  test('names the customer of an invoice event with an expanded customer', async () => {
    expect(
      await check(event({ object: 'invoice', customer: { id: 'cus_2' } })),
    ).toEqual({ ok: true, subject: { kind: 'customer', customerId: 'cus_2' } })
  })

  test('names the customer of an event about a customer', async () => {
    expect(await check(event({ object: 'customer', id: 'cus_3' }))).toEqual({
      ok: true,
      subject: { kind: 'customer', customerId: 'cus_3' },
    })
  })

  test('names the refund of an event about a refund', async () => {
    expect(
      await check(event({ object: 'refund', id: 're_1', customer: 'cus_1' })),
    ).toEqual({ ok: true, subject: { kind: 'refund', refundId: 're_1' } })
  })

  test('has nothing to read in an event with no customer', async () => {
    expect(await check(event({ object: 'product' }))).toEqual({
      ok: false,
      reason: 'no_subject',
    })
  })

  test('refuses an event signed with another secret', async () => {
    expect(
      await check(
        event({ object: 'subscription', customer: 'cus_1' }),
        'whsec_other',
      ),
    ).toEqual({ ok: false, reason: 'invalid_signature' })
  })

  test('refuses a signed body that is not JSON', async () => {
    expect(await check('not json')).toEqual({ ok: false, reason: 'malformed' })
  })

  test('refuses every event when no webhook secret is set', async () => {
    const billing = createStripeBilling({
      secretKey: 'sk_test_fixture',
      productId: 'prod_kotivalo',
      now: () => now,
    })
    const body = event({ object: 'subscription', customer: 'cus_1' })

    expect(
      await billing.subjectOfEvent(
        body,
        await signEvent(body, 'whsec_fixture', seconds),
      ),
    ).toEqual({ ok: false, reason: 'invalid_signature' })
  })
})

/** A key made of parts, so no fixture looks like a real key to a secret scanner. */
const fixtureKey = (kind: string, mode: string, rest: string) =>
  [kind, mode, rest].join('_')

describe('Paying for Kotivalo Plus', () => {
  test('Only cards are offered', async () => {
    const { billing, calls } = billingWith(
      json(newSession),
      json({ data: [newSession] }),
    )

    await billing.openCheckout({
      customerId: 'cus_1',
      interval: 'year',
      locale: 'fi',
      successUrl: 'https://app.test/plus/ready',
      cancelUrl: 'https://app.test/plus',
    })

    const { body } = calls[0]
    expect(body.get('allowed_payment_method_types[0]')).toBe('card')
    expect(body.get('wallet_options[link][display]')).toBe('never')
  })
})

describe('Where Kotivalo Plus is sold', () => {
  const env = (overrides: Partial<PaymentsEnv>): PaymentsEnv => ({
    PAYMENTS: 'stripe',
    APP_ENVIRONMENT: 'staging',
    STRIPE_PRODUCT_ID: 'prod_kotivalo',
    STRIPE_SECRET_KEY: 'sk_test_fixture',
    ...overrides,
  })

  test('sells nothing when payments are off', () => {
    expect(createBilling(env({ PAYMENTS: 'off' }))).toBeUndefined()
  })

  test('uses the fake for local runs', () => {
    expect(createBilling(env({ PAYMENTS: 'fake' }))).toBeDefined()
  })

  test('the fake can be closed for one request', () => {
    expect(
      createBilling(env({ PAYMENTS: 'fake' }), { closed: true }),
    ).toBeUndefined()
  })

  test('a request cannot close the real provider', () => {
    expect(createBilling(env({}), { closed: true })).toBeDefined()
  })

  test('an unknown setting fails loudly', () => {
    expect(() => createBilling(env({ PAYMENTS: 'paypal' }))).toThrow(
      /Unknown PAYMENTS/,
    )
  })

  test('new purchases start only when the setting is open', () => {
    for (const PAYMENTS of ['fake', 'stripe']) {
      expect(plusSalesOpen({ PAYMENTS, PLUS_SALES: 'open' })).toBe(true)
      expect(plusSalesOpen({ PAYMENTS, PLUS_SALES: 'closed' })).toBe(false)
    }
  })

  test('a request closes new purchases only with the fake', () => {
    const closed = { closed: true }
    const open = { PLUS_SALES: 'open' }
    expect(plusSalesOpen({ ...open, PAYMENTS: 'fake' }, closed)).toBe(false)
    expect(plusSalesOpen({ ...open, PAYMENTS: 'stripe' }, closed)).toBe(true)
  })

  test.each(['', 'yes'])('fails loudly for PLUS_SALES "%s"', (PLUS_SALES) => {
    expect(() => plusSalesOpen({ PAYMENTS: 'fake', PLUS_SALES })).toThrow(
      /Unknown PLUS_SALES/,
    )
  })

  test.each(['STRIPE_SECRET_KEY', 'STRIPE_PRODUCT_ID'] as const)(
    'fails without %s',
    (name) => {
      expect(() => createBilling(env({ [name]: undefined }))).toThrow(name)
    },
  )

  test('A live key is refused outside production', () => {
    const attempt = () =>
      createBilling(
        env({ STRIPE_SECRET_KEY: fixtureKey('sk', 'live', 'secretvalue') }),
      )

    expect(attempt).toThrow('STRIPE_SECRET_KEY')
    expect(attempt).not.toThrow('secretvalue')
  })

  test('a restricted live key is refused outside production', () => {
    expect(() =>
      createBilling(
        env({ STRIPE_SECRET_KEY: fixtureKey('rk', 'live', 'secretvalue') }),
      ),
    ).toThrow('STRIPE_SECRET_KEY')
  })

  test('a test key is refused in production', () => {
    expect(() =>
      createBilling(
        env({
          APP_ENVIRONMENT: 'production',
          STRIPE_SECRET_KEY: fixtureKey('sk', 'test', 'x'),
        }),
      ),
    ).toThrow('STRIPE_SECRET_KEY')
  })

  test('a live key works in production', () => {
    expect(
      createBilling(
        env({
          APP_ENVIRONMENT: 'production',
          STRIPE_SECRET_KEY: fixtureKey('sk', 'live', 'x'),
        }),
      ),
    ).toBeDefined()
  })

  test('something that is no Stripe key is refused', () => {
    expect(() => createBilling(env({ STRIPE_SECRET_KEY: 'whatever' }))).toThrow(
      'STRIPE_SECRET_KEY',
    )
  })
})
