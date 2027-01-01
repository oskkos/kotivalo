// The payment providers behind the context's `billing` (src/server/billing/
// billing.ts; openspec: plus-subscription):
// - stripe: Stripe's HTTPS API over `fetch`, the version pinned per request.
//   Stripe's SDK is not used: a handful of form-encoded calls and one HMAC
//   don't justify its size in a Worker with a 3 MB limit.
// - fake (billing-fake.server.ts): keeps customers and subscriptions in
//   memory, for local runs and tests, so they never need a network
// - off: nothing is sold; `createBilling()` returns undefined
// PAYMENTS in wrangler.jsonc picks one, as EMAIL_TRANSPORT does. Whether a new
// purchase can be started is a setting of its own, PLUS_SALES (plusSalesOpen).
import { z } from 'zod'
import { plusPrice } from '#/lib/plus-price'
import {
  BillingError,
  billingFailureOfStatus,
  type Billing,
  type BillingFailure,
  type ProviderSubscription,
} from '#/server/billing/billing'
import { subjectOfSignedEvent } from '#/server/billing/event'
import { createFakeBilling } from './billing-fake.server'

const STRIPE_URL = 'https://api.stripe.com/v1'

/** The API version every request pins, so a change on Stripe's side is ours to take. */
export const STRIPE_API_VERSION = '2026-12-16.endive'

/** A failed Stripe call: the failure and Stripe's own error code, never a key. */
export class StripeError extends BillingError {
  override name = 'StripeError'

  constructor(
    failure: BillingFailure,
    message: string,
    readonly code?: string,
    options?: ErrorOptions,
  ) {
    super(failure, message, options)
  }
}

type Params = Record<string, string | number | boolean | undefined>

const subscriptionSchema = z.object({
  id: z.string(),
  // A status this code doesn't know gives no Plus.
  status: z
    .enum([
      'incomplete',
      'incomplete_expired',
      'trialing',
      'active',
      'past_due',
      'canceled',
      'unpaid',
      'paused',
    ])
    .catch('incomplete'),
  start_date: z.number(),
  cancel_at: z.number().nullish(),
  ended_at: z.number().nullish(),
  cancel_at_period_end: z.boolean().nullish(),
  items: z.object({
    data: z.array(
      z.object({
        current_period_end: z.number(),
        price: z.object({
          unit_amount: z.number().nullable(),
          recurring: z.object({ interval: z.string() }).nullable(),
        }),
      }),
    ),
  }),
})

const listOf = <T extends z.ZodType>(item: T) =>
  z.object({ data: z.array(item) })

const idOnly = z.object({ id: z.string() })
const refundSchema = z.object({
  status: z.string().nullish(),
  metadata: z.record(z.string(), z.string()).nullish(),
})
const checkoutSession = z.object({ id: z.string(), created: z.number() })
const newCheckout = checkoutSession.extend({ url: z.string().nullable() })
const urlOnly = z.object({ url: z.string().nullable() })
const invoicePayments = listOf(
  z.object({
    payment: z.object({
      type: z.string(),
      payment_intent: z.string().nullish(),
    }),
  }),
)

/** A subscription as the app keeps it, or undefined for one it can't use. */
function toSubscription(
  raw: z.infer<typeof subscriptionSchema>,
): ProviderSubscription | undefined {
  const item = raw.items.data.at(0)
  const interval = item?.price.recurring?.interval
  if (
    !item ||
    (interval !== 'month' && interval !== 'year') ||
    item.price.unit_amount === null
  ) {
    return undefined
  }
  const periodEnd = new Date(item.current_period_end * 1000)
  // One ended at once has only `ended_at`. Under the flexible billing mode a
  // planned end is `cancel_at`; the older flag is read too.
  let endsAt: Date | null = null
  if (raw.ended_at != null) {
    endsAt = new Date(raw.ended_at * 1000)
  } else if (raw.cancel_at != null) {
    endsAt = new Date(raw.cancel_at * 1000)
  } else if (raw.cancel_at_period_end) {
    endsAt = periodEnd
  }
  return {
    id: raw.id,
    status: raw.status,
    interval,
    amount: item.price.unit_amount,
    startedAt: new Date(raw.start_date * 1000),
    periodEnd,
    endsAt,
  }
}

export function createStripeBilling(options: {
  secretKey: string
  productId: string
  /** Signs the events; without it every event is refused. */
  webhookSecret?: string
  fetch?: typeof fetch
  now?: () => Date
}): Billing {
  // Called through a closure: Workers throws "Illegal invocation" when the
  // global fetch is called detached from its receiver.
  const doFetch =
    options.fetch ??
    ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init))
  const now = options.now ?? (() => new Date())

  async function call<T extends z.ZodType>(
    schema: T,
    method: 'GET' | 'POST' | 'DELETE',
    path: string,
    params: Params = {},
    idempotencyKey?: string,
  ): Promise<z.infer<T>> {
    const body = new URLSearchParams()
    for (const [name, value] of Object.entries(params)) {
      if (value !== undefined) {
        body.set(name, String(value))
      }
    }
    const headers: Record<string, string> = {
      Authorization: `Bearer ${options.secretKey}`,
      'Stripe-Version': STRIPE_API_VERSION,
    }
    if (idempotencyKey !== undefined) {
      headers['Idempotency-Key'] = idempotencyKey
    }
    const query = method === 'GET' && body.size > 0 ? `?${body.toString()}` : ''
    const init: RequestInit = { method, headers }
    if (method !== 'GET') {
      headers['Content-Type'] = 'application/x-www-form-urlencoded'
      init.body = body.toString()
    }
    let response: Response
    try {
      response = await doFetch(`${STRIPE_URL}${path}${query}`, init)
    } catch (cause) {
      throw new StripeError(
        'unavailable',
        'Could not reach Stripe',
        undefined,
        { cause },
      )
    }
    if (!response.ok) {
      let code: string | undefined
      try {
        const error = z
          .object({ error: z.object({ code: z.string().optional() }) })
          .parse(await response.json())
        code = error.error.code
      } catch {
        // No readable error body: the status says enough.
      }
      // Stripe's own code and the id that finds the request in its Dashboard,
      // never the message or the request: errors end up in logs.
      const requestId = response.headers.get('request-id')
      throw new StripeError(
        billingFailureOfStatus(response.status),
        `Stripe responded ${String(response.status)}${code ? ` ${code}` : ''}${requestId ? ` (${requestId})` : ''}`,
        code,
      )
    }
    let json: unknown
    try {
      json = await response.json()
    } catch (cause) {
      throw new StripeError(
        'unavailable',
        'Stripe sent an unreadable answer',
        undefined,
        { cause },
      )
    }
    const parsed = schema.safeParse(json)
    if (!parsed.success) {
      throw new StripeError('rejected', 'Stripe sent an unexpected answer')
    }
    return parsed.data
  }

  const subscriptionOf = (id: string) =>
    call(subscriptionSchema, 'GET', `/subscriptions/${id}`)

  async function endNow(subscriptionId: string): Promise<void> {
    let subscription: z.infer<typeof subscriptionSchema>
    try {
      subscription = await subscriptionOf(subscriptionId)
    } catch (error) {
      if (error instanceof StripeError && error.code === 'resource_missing') {
        return
      }
      throw error
    }
    if (
      subscription.status === 'canceled' ||
      subscription.status === 'incomplete_expired'
    ) {
      return
    }
    await call(
      subscriptionSchema,
      'DELETE',
      `/subscriptions/${subscriptionId}`,
      {
        invoice_now: false,
        prorate: false,
      },
    )
  }

  async function closeCheckouts(
    customerId: string,
    except?: z.infer<typeof checkoutSession>,
  ): Promise<void> {
    const open = await call(
      listOf(checkoutSession),
      'GET',
      '/checkout/sessions',
      { customer: customerId, status: 'open', limit: 100 },
    )
    // Of `except` and the others the newest stays, so two starts at the same
    // time agree on which one.
    const kept =
      except &&
      open.data.reduce(
        (newest, session) =>
          session.created > newest.created ||
          (session.created === newest.created && session.id > newest.id)
            ? session
            : newest,
        except,
      )
    for (const session of open.data) {
      if (session.id === kept?.id) {
        continue
      }
      try {
        await call(idOnly, 'POST', `/checkout/sessions/${session.id}/expire`)
      } catch (error) {
        // Paid or expired in the meantime: nothing left to close.
        if (!(error instanceof StripeError) || error.failure !== 'rejected') {
          throw error
        }
      }
    }
  }

  return {
    closeCheckouts: (customerId) => closeCheckouts(customerId),

    async createCustomer({ userId, email, locale }) {
      const customer = await call(
        idOnly,
        'POST',
        '/customers',
        {
          email,
          'preferred_locales[0]': locale,
          'metadata[user_id]': userId,
        },
        `customer-${userId}`,
      )
      return { customerId: customer.id }
    },

    async updateCustomerEmail(customerId, email) {
      await call(idOnly, 'POST', `/customers/${customerId}`, { email })
    },

    async openCheckout(request) {
      const session = await call(newCheckout, 'POST', '/checkout/sessions', {
        mode: 'subscription',
        customer: request.customerId,
        locale: request.locale,
        // Cards only, whatever the account has turned on: Apple Pay and
        // Google Pay come with them, and Stripe's own wallet Link stays out.
        // The purchase page says so, and the order button is judged for the
        // card page alone.
        'allowed_payment_method_types[0]': 'card',
        'wallet_options[link][display]': 'never',
        success_url: request.successUrl,
        cancel_url: request.cancelUrl,
        // Stripe refuses `submit_type: 'pay'` for a subscription, so the text
        // by the button says that the order obliges to pay (design decision 6).
        'custom_text[submit][message]': request.submitMessage,
        'line_items[0][quantity]': 1,
        'line_items[0][price_data][currency]': 'eur',
        'line_items[0][price_data][product]': options.productId,
        'line_items[0][price_data][unit_amount]': plusPrice(request.interval),
        'line_items[0][price_data][recurring][interval]': request.interval,
      })
      if (session.url === null) {
        throw new StripeError('rejected', 'Stripe gave no payment page')
      }
      // A forgotten tab must not buy a second subscription (design decision
      // 6). After creating, so that a start at the same time is seen too.
      await closeCheckouts(request.customerId, session)
      return { url: session.url }
    },

    async openPortal(request) {
      const session = await call(urlOnly, 'POST', '/billing_portal/sessions', {
        customer: request.customerId,
        locale: request.locale,
        return_url: request.returnUrl,
        ...(request.endSubscriptionId === undefined
          ? {}
          : {
              'flow_data[type]': 'subscription_cancel',
              'flow_data[subscription_cancel][subscription]':
                request.endSubscriptionId,
              'flow_data[after_completion][type]': 'redirect',
              'flow_data[after_completion][redirect][return_url]':
                request.returnUrl,
            }),
      })
      if (session.url === null) {
        throw new StripeError('rejected', 'Stripe gave no management page')
      }
      return { url: session.url }
    },

    async subscriptions(customerId) {
      const list = await call(
        listOf(subscriptionSchema),
        'GET',
        '/subscriptions',
        { customer: customerId, status: 'all', limit: 100 },
      )
      return list.data.flatMap((raw) => toSubscription(raw) ?? [])
    },

    async refundAndEnd(subscriptionId) {
      const invoices = await call(listOf(idOnly), 'GET', '/invoices', {
        subscription: subscriptionId,
        status: 'paid',
        limit: 10,
      })
      const paymentIntents = new Set<string>()
      for (const invoice of invoices.data) {
        const payments = await call(
          invoicePayments,
          'GET',
          '/invoice_payments',
          { invoice: invoice.id, status: 'paid', limit: 10 },
        )
        for (const { payment } of payments.data) {
          if (payment.type !== 'payment_intent' || !payment.payment_intent) {
            throw new StripeError('rejected', 'A payment cannot be refunded')
          }
          paymentIntents.add(payment.payment_intent)
        }
      }
      // Never "refunded" without a refund: an operator looks at it instead.
      if (paymentIntents.size === 0) {
        throw new StripeError('rejected', 'Found no payment to refund')
      }
      for (const paymentIntent of paymentIntents) {
        let refund: z.infer<typeof refundSchema>
        try {
          refund = await call(
            refundSchema,
            'POST',
            '/refunds',
            {
              payment_intent: paymentIntent,
              // Ties a refund that fails later to its purchase.
              'metadata[subscription_id]': subscriptionId,
            },
            `withdraw-${subscriptionId}-${paymentIntent}`,
          )
        } catch (error) {
          // Refunded by an earlier try: the money is back already.
          if (
            !(error instanceof StripeError) ||
            error.code !== 'charge_already_refunded'
          ) {
            throw error
          }
          continue
        }
        if (refund.status === 'failed' || refund.status === 'canceled') {
          throw new StripeError('rejected', `The refund is ${refund.status}`)
        }
      }
      await endNow(subscriptionId)
    },

    async refund(refundId) {
      const refund = await call(
        refundSchema,
        'GET',
        `/refunds/${encodeURIComponent(refundId)}`,
      )
      return {
        status: refund.status ?? 'unknown',
        subscriptionId: refund.metadata?.subscription_id,
      }
    },

    endNow,

    subjectOfEvent: (rawBody, signature) =>
      subjectOfSignedEvent({
        rawBody,
        signature,
        secret: options.webhookSecret,
        now: now(),
      }),
  }
}

/** What the payment settings read from the environment. */
export interface PaymentsEnv {
  PAYMENTS: string
  APP_ENVIRONMENT: string
  STRIPE_PRODUCT_ID: string
  STRIPE_SECRET_KEY?: string
  STRIPE_WEBHOOK_SECRET?: string
}

/** True when the key is Stripe's live mode (a secret or restricted key). */
function isLiveKey(key: string): boolean {
  return key.startsWith('sk_live_') || key.startsWith('rk_live_')
}

function isTestKey(key: string): boolean {
  return key.startsWith('sk_test_') || key.startsWith('rk_test_')
}

/**
 * Whether PLUS_SALES lets new purchases start (openspec: plus-subscription);
 * they also need a provider. An unknown value fails loudly, as PAYMENTS does.
 * `closed` is a request's own wish to see new purchases closed, honoured only
 * with the fake; nothing a request says can open them.
 */
export function plusSalesOpen(
  env: { PAYMENTS: string; PLUS_SALES: string },
  options: { closed?: boolean } = {},
): boolean {
  switch (env.PLUS_SALES) {
    case 'open':
      return !(env.PAYMENTS === 'fake' && options.closed)
    case 'closed':
      return false
    default:
      throw new Error(`Unknown PLUS_SALES "${env.PLUS_SALES}"`)
  }
}

/**
 * The provider for this environment, or undefined when there is none.
 * Misconfiguration fails loudly, naming the setting and never the key.
 * `closed` is a request's own wish to see selling closed: honoured only by
 * the fake, so a header can never close (or open) the real thing.
 */
export function createBilling(
  env: PaymentsEnv,
  options: { closed?: boolean; fetch?: typeof fetch } = {},
): Billing | undefined {
  switch (env.PAYMENTS) {
    case 'off':
      return undefined
    case 'fake':
      return options.closed ? undefined : createFakeBilling()
    case 'stripe': {
      const key = env.STRIPE_SECRET_KEY
      if (!key) {
        throw new Error('PAYMENTS is "stripe" but STRIPE_SECRET_KEY is not set')
      }
      if (!env.STRIPE_PRODUCT_ID) {
        throw new Error('PAYMENTS is "stripe" but STRIPE_PRODUCT_ID is not set')
      }
      const production = env.APP_ENVIRONMENT === 'production'
      if (isLiveKey(key) && !production) {
        throw new Error(
          'STRIPE_SECRET_KEY is a live key outside production: use Stripe’s test mode',
        )
      }
      if (production && !isLiveKey(key)) {
        throw new Error('STRIPE_SECRET_KEY is not a live key in production')
      }
      if (!production && !isTestKey(key)) {
        throw new Error('STRIPE_SECRET_KEY is not a Stripe test key')
      }
      return createStripeBilling({
        secretKey: key,
        productId: env.STRIPE_PRODUCT_ID,
        webhookSecret: env.STRIPE_WEBHOOK_SECRET,
        fetch: options.fetch,
      })
    }
    default:
      throw new Error(`Unknown PAYMENTS "${env.PAYMENTS}"`)
  }
}
