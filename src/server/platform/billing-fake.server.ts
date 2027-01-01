// The fake payment provider behind PAYMENTS=fake (local runs, tests, CI): the
// same `Billing` interface from memory, as the capture mailer does for email.
// Its "payment page" is GET /api/test/payments (test-payments.server.ts), so
// Playwright walks the same redirects as with Stripe. State lives in the
// isolate, like the captured emails (openspec: plus-subscription, design
// decision 10).
import { plusPrice, type PlusInterval } from '#/lib/plus-price'
import {
  BillingError,
  type Billing,
  type BillingFailure,
  type ProviderSubscription,
  type SubscriptionStatus,
} from '#/server/billing/billing'
import { subjectOfSignedEvent } from '#/server/billing/event'
import { signEvent } from '#/server/billing/signature'

/** The fake's webhook secret: public, for local runs and tests only. */
export const FAKE_WEBHOOK_SECRET = 'whsec_fake_development_only'

interface FakeCustomer {
  id: string
  userId: string
  email: string
  locale: string
}

interface FakeSession {
  id: string
  customerId: string
  interval: PlusInterval
  successUrl: string
  cancelUrl: string
  submitMessage: string | undefined
  open: boolean
}

interface FakePortal {
  id: string
  customerId: string
  returnUrl: string
  /** Only the ending of this subscription. */
  endSubscriptionId: string | undefined
}

interface FakeSubscription extends ProviderSubscription {
  customerId: string
  /** Cents paid and cents refunded, for tests. */
  paid: number
  refunded: number
}

interface FakeRefund {
  id: string
  subscriptionId: string
  status: 'succeeded' | 'failed' | 'canceled'
}

const refunds = new Map<string, FakeRefund>()
const customers = new Map<string, FakeCustomer>()
const sessions = new Map<string, FakeSession>()
const portals = new Map<string, FakePortal>()
const subscriptions = new Map<string, FakeSubscription>()
let failure: BillingFailure | undefined
let clock: (() => Date) | undefined

// Random, not counted: the local database outlives the server, so an id used
// before a restart may still be stored.
const nextId = (prefix: string) => `${prefix}_fake_${crypto.randomUUID()}`
const currentTime = () => (clock ?? (() => new Date()))()

function periodEndOf(start: Date, interval: PlusInterval): Date {
  const end = new Date(start)
  if (interval === 'year') {
    end.setUTCFullYear(end.getUTCFullYear() + 1)
  } else {
    end.setUTCMonth(end.getUTCMonth() + 1)
  }
  return end
}

function guard(): void {
  if (failure !== undefined) {
    throw new BillingError(failure, 'The fake provider is set to fail')
  }
}

function plain(subscription: FakeSubscription): ProviderSubscription {
  return {
    id: subscription.id,
    status: subscription.status,
    interval: subscription.interval,
    amount: subscription.amount,
    startedAt: subscription.startedAt,
    periodEnd: subscription.periodEnd,
    endsAt: subscription.endsAt,
  }
}

function startSubscription(
  customerId: string,
  interval: PlusInterval,
  status: SubscriptionStatus,
): FakeSubscription {
  const startedAt = currentTime()
  const amount = plusPrice(interval)
  const subscription: FakeSubscription = {
    id: nextId('sub'),
    status,
    interval,
    amount,
    startedAt,
    periodEnd: periodEndOf(startedAt, interval),
    endsAt: null,
    customerId,
    paid: status === 'incomplete' ? 0 : amount,
    refunded: 0,
  }
  subscriptions.set(subscription.id, subscription)
  return subscription
}

/**
 * Runs a call as an async one: a failure, set or thrown, is a rejection, as
 * with the real provider.
 */
function run<T>(work: () => T): Promise<T> {
  return new Promise((resolve) => {
    guard()
    resolve(work())
  })
}

function closeSessions(customerId: string): void {
  for (const session of sessions.values()) {
    if (session.customerId === customerId) {
      session.open = false
    }
  }
}

export function createFakeBilling(): Billing {
  return {
    createCustomer: ({ userId, email, locale }) =>
      run(() => {
        const existing = [...customers.values()].find(
          (customer) => customer.userId === userId,
        )
        if (existing) {
          return { customerId: existing.id }
        }
        const customer = { id: nextId('cus'), userId, email, locale }
        customers.set(customer.id, customer)
        return { customerId: customer.id }
      }),

    updateCustomerEmail: (customerId, email) =>
      run(() => {
        const customer = customers.get(customerId)
        if (!customer) {
          throw new BillingError('rejected', 'No such customer')
        }
        customer.email = email
      }),

    openCheckout: (request) =>
      run(() => {
        closeSessions(request.customerId)
        const session: FakeSession = {
          id: nextId('cs'),
          customerId: request.customerId,
          interval: request.interval,
          successUrl: request.successUrl,
          cancelUrl: request.cancelUrl,
          submitMessage: request.submitMessage,
          open: true,
        }
        sessions.set(session.id, session)
        const origin = new URL(request.successUrl).origin
        return { url: `${origin}/api/test/payments?session=${session.id}` }
      }),

    closeCheckouts: (customerId) =>
      run(() => {
        closeSessions(customerId)
      }),

    openPortal: (request) =>
      run(() => {
        const portal: FakePortal = {
          id: nextId('bps'),
          customerId: request.customerId,
          returnUrl: request.returnUrl,
          endSubscriptionId: request.endSubscriptionId,
        }
        portals.set(portal.id, portal)
        const origin = new URL(request.returnUrl).origin
        return { url: `${origin}/api/test/payments?portal=${portal.id}` }
      }),

    subscriptions: (customerId) =>
      run(() =>
        [...subscriptions.values()]
          .filter((subscription) => subscription.customerId === customerId)
          .map(plain),
      ),

    refundAndEnd: (subscriptionId) =>
      run(() => {
        const subscription = subscriptions.get(subscriptionId)
        if (!subscription) {
          throw new BillingError('rejected', 'No such subscription')
        }
        // Refunds what was paid once, however many times it is called.
        if (subscription.refunded === 0 && subscription.paid > 0) {
          const id = nextId('re')
          refunds.set(id, { id, subscriptionId, status: 'succeeded' })
        }
        subscription.refunded = subscription.paid
        if (subscription.status !== 'canceled') {
          subscription.status = 'canceled'
          subscription.endsAt = currentTime()
        }
      }),

    refund: (refundId) =>
      run(() => {
        const refund = refunds.get(refundId)
        if (!refund) {
          throw new BillingError('rejected', 'No such refund')
        }
        return {
          status: refund.status,
          subscriptionId: refund.subscriptionId,
        }
      }),

    endNow: (subscriptionId) =>
      run(() => {
        const subscription = subscriptions.get(subscriptionId)
        if (subscription && subscription.status !== 'canceled') {
          subscription.status = 'canceled'
          subscription.endsAt = currentTime()
        }
      }),

    subjectOfEvent: (rawBody, signature) =>
      subjectOfSignedEvent({
        rawBody,
        signature,
        secret: FAKE_WEBHOOK_SECRET,
        now: currentTime(),
      }),
  }
}

/** What the fake's payment page can do (test-payments.server.ts). */
export const fakeCheckout = {
  find: (id: string): FakeSession | undefined => sessions.get(id),

  /** The customer pays: returns where the browser goes next. */
  pay(id: string, outcome: 'paid' | 'unconfirmed'): string | undefined {
    const session = sessions.get(id)
    if (!session?.open) {
      return undefined
    }
    session.open = false
    startSubscription(
      session.customerId,
      session.interval,
      outcome === 'paid' ? 'active' : 'incomplete',
    )
    return session.successUrl
  },

  leave: (id: string): string | undefined => sessions.get(id)?.cancelUrl,

  findPortal: (id: string): FakePortal | undefined => portals.get(id),

  /** The subscriptions of a portal's customer, newest first. */
  subscriptionsOf: (customerId: string): ProviderSubscription[] =>
    [...subscriptions.values()]
      .filter((subscription) => subscription.customerId === customerId)
      .reverse()
      .map(plain),
}

/** Things that happen at the provider without the app: for the page and tests. */
export type FakeChange =
  'end_at_period_end' | 'fail_renewal' | 'recover' | 'give_up' | 'confirm'

export function changeFakeSubscription(
  subscriptionId: string,
  change: FakeChange,
): boolean {
  const subscription = subscriptions.get(subscriptionId)
  if (!subscription) {
    return false
  }
  switch (change) {
    case 'end_at_period_end':
      subscription.endsAt = subscription.periodEnd
      break
    case 'fail_renewal':
      subscription.status = 'past_due'
      break
    case 'recover':
    case 'confirm':
      subscription.status = 'active'
      break
    case 'give_up':
      subscription.status = 'canceled'
      subscription.endsAt = currentTime()
      break
  }
  return true
}

/** For tests: the fake's contents and controls, and a way to start clean. */
export const fakeProvider = {
  reset(): void {
    customers.clear()
    sessions.clear()
    portals.clear()
    subscriptions.clear()
    refunds.clear()
    failure = undefined
    clock = undefined
  },
  /** Every call fails with this, until it is called with undefined. */
  fail(next: BillingFailure | undefined): void {
    failure = next
  },
  /** The time the fake sees: when subscriptions start and end. */
  setClock(next: (() => Date) | undefined): void {
    clock = next
  },
  customers: (): FakeCustomer[] => [...customers.values()],
  customerOf: (userId: string): FakeCustomer | undefined =>
    [...customers.values()].find((customer) => customer.userId === userId),
  subscriptions: (customerId?: string): FakeSubscription[] =>
    [...subscriptions.values()].filter(
      (subscription) =>
        customerId === undefined || subscription.customerId === customerId,
    ),
  openSessions: (customerId: string): FakeSession[] =>
    [...sessions.values()].filter(
      (session) => session.customerId === customerId && session.open,
    ),
  /** Pays the customer's open payment page, as the browser would. */
  payOpenSession(
    customerId: string,
    outcome: 'paid' | 'unconfirmed' = 'paid',
  ): void {
    const session = [...sessions.values()].find(
      (candidate) => candidate.customerId === customerId && candidate.open,
    )
    if (session) {
      fakeCheckout.pay(session.id, outcome)
    }
  },
  /** The refund made for the subscription. */
  refundOf: (subscriptionId: string): FakeRefund | undefined =>
    [...refunds.values()].find(
      (refund) => refund.subscriptionId === subscriptionId,
    ),
  /** An accepted refund fails afterwards, as a bank can make it. */
  failRefund(refundId: string, status: 'failed' | 'canceled' = 'failed'): void {
    const refund = refunds.get(refundId)
    if (refund) {
      refund.status = status
    }
  },
  /** An event about the customer, signed as the provider signs it. */
  eventFor(customerId: string, options: EventOptions = {}) {
    return signedEvent(
      'customer.subscription.updated',
      { object: 'subscription', customer: customerId },
      options,
    )
  },
  /** An event about a refund, signed as the provider signs it. */
  refundEventFor(refundId: string, options: EventOptions = {}) {
    return signedEvent(
      'refund.failed',
      { object: 'refund', id: refundId },
      options,
    )
  },
}

interface EventOptions {
  secret?: string
  at?: Date
}

async function signedEvent(
  type: string,
  object: Record<string, string>,
  options: EventOptions,
): Promise<{ body: string; signature: string }> {
  const body = JSON.stringify({ id: nextId('evt'), type, data: { object } })
  const at = options.at ?? currentTime()
  return {
    body,
    signature: await signEvent(
      body,
      options.secret ?? FAKE_WEBHOOK_SECRET,
      Math.floor(at.getTime() / 1000),
    ),
  }
}
