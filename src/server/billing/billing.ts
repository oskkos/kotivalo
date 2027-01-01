// Taking payment for Kotivalo Plus, independent of who takes it (CLAUDE.md,
// "Cloudflare stays inside src/server/platform/"): the same shape as
// `server/push/`. Features call the request context's `billing`; Stripe's
// adapter and the fake are in src/server/platform/ (openspec:
// plus-subscription, design decision 2). The context's `billing` is
// `undefined` when there is no provider (`PAYMENTS` is `off`).
import type { PlusInterval } from '#/lib/plus-price'

/**
 * A subscription's status at the provider. `incomplete` is a first payment
 * that hasn't succeeded; the others are the provider's own.
 */
export type SubscriptionStatus =
  | 'incomplete'
  | 'incomplete_expired'
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'canceled'
  | 'unpaid'
  | 'paused'

/** One subscription of a customer, as the provider reports it. */
export interface ProviderSubscription {
  id: string
  status: SubscriptionStatus
  interval: PlusInterval
  /** The price per interval in cents, as bought. */
  amount: number
  /** When the subscription started. */
  startedAt: Date
  /** The end of the period that has been paid for. */
  periodEnd: Date
  /** When it ended, or the planned end when it has been ended, else null. */
  endsAt: Date | null
}

/** A refund the provider has accepted; it can still fail afterwards. */
export interface ProviderRefund {
  /** The provider's status, e.g. `succeeded`, `failed` or `canceled`. */
  status: string
  /** The subscription it was made for; none for one made by hand there. */
  subscriptionId: string | undefined
}

/** A page of the provider's own that the user is sent to. */
export interface ProviderPage {
  url: string
}

export interface CheckoutRequest {
  customerId: string
  interval: PlusInterval
  /** The language of the provider's page. */
  locale: string
  successUrl: string
  cancelUrl: string
  /**
   * Text by the pay button: the renewal and the right to withdraw, in the
   * page's language.
   */
  submitMessage?: string
}

export interface PortalRequest {
  customerId: string
  locale: string
  returnUrl: string
  /**
   * Opens only the ending of this subscription, and sends the user to
   * `returnUrl` once it is done. Without it the whole management page opens.
   */
  endSubscriptionId?: string
}

/**
 * Why a signed event was not accepted:
 * - `invalid_signature`: missing, malformed, wrong secret or too old.
 * - `malformed`: the signature is fine but the body isn't an event.
 * - `no_subject`: an event about neither a refund nor a customer; nothing to
 *   read.
 */
export type EventRefusal = 'invalid_signature' | 'malformed' | 'no_subject'

/** What a signed event says to read from the provider, and nothing else. */
export type EventSubject =
  | { kind: 'customer'; customerId: string }
  | { kind: 'refund'; refundId: string }

export type EventResult =
  { ok: true; subject: EventSubject } | { ok: false; reason: EventRefusal }

export interface Billing {
  /** A customer for the user, once: the same user gets the same customer. */
  createCustomer(input: {
    userId: string
    email: string
    locale: string
  }): Promise<{ customerId: string }>
  updateCustomerEmail(customerId: string, email: string): Promise<void>
  /**
   * Opens a payment page and closes the customer's other open ones; of two
   * opened at the same time one stays.
   */
  openCheckout(request: CheckoutRequest): Promise<ProviderPage>
  /** Closes the customer's open payment pages, so none can be paid later. */
  closeCheckouts(customerId: string): Promise<void>
  openPortal(request: PortalRequest): Promise<ProviderPage>
  /** Every subscription of the customer. */
  subscriptions(customerId: string): Promise<ProviderSubscription[]>
  /**
   * Refunds everything paid for the subscription and ends it at once. Safe to
   * repeat: it refunds once (design decision 7). Throws, and leaves the
   * subscription as it is, when it finds no payment it can refund or the
   * refund fails.
   */
  refundAndEnd(subscriptionId: string): Promise<void>
  /** Reads a refund by its id. */
  refund(refundId: string): Promise<ProviderRefund>
  /** Ends the subscription at once without a refund. */
  endNow(subscriptionId: string): Promise<void>
  /**
   * Checks a webhook's signature and says what the event is about: a refund,
   * or a customer. Nothing else of the event is trusted: the state is read
   * with `refund()` or `subscriptions()`.
   */
  subjectOfEvent(
    rawBody: string,
    signature: string | null,
  ): Promise<EventResult>
}

/**
 * Why a call failed:
 * - `unavailable`: the provider failed or could not be reached (5xx, network).
 * - `rate_limited`: too many requests (429); may succeed later.
 * - `rejected`: it refused the request (400, 404, 409, ...): a bug or a
 *   state that has changed; retrying won't help.
 * - `unauthorized`: it refused our identity (401, 403): the key is wrong.
 */
export type BillingFailure =
  'unavailable' | 'rate_limited' | 'rejected' | 'unauthorized'

export class BillingError extends Error {
  override name = 'BillingError'

  constructor(
    readonly failure: BillingFailure,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options)
  }
}

/** The failure a provider's response status means. */
export function billingFailureOfStatus(status: number): BillingFailure {
  if (status === 429) {
    return 'rate_limited'
  }
  if (status === 401 || status === 403) {
    return 'unauthorized'
  }
  if (status >= 500) {
    return 'unavailable'
  }
  return 'rejected'
}
