// Buying Kotivalo Plus and following the subscription (openspec:
// plus-subscription): the logic behind functions.ts and the webhook, with its
// dependencies passed in so Workers tests can drive it.
import type { UserRepository } from '#/features/authentication/user.repository.server'
import type { PlanRepository } from '#/features/plus/plan.repository.server'
import { isoDateInFinland, type IsoDate } from '#/lib/dates'
import { plusPrice, type PlusInterval } from '#/lib/plus-price'
import type { AlertReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { baseLocale, isLocale, type Locale } from '#/paraglide/runtime.js'
import { BillingError, type Billing } from '#/server/billing/billing'
import type { SendEmail } from '#/server/email/email'
import type { Seller } from '#/lib/seller'
import type { Logger } from '#/server/log/log'
import type { LimitRule } from '#/server/platform/limits.server'
import type {
  BillingRepository,
  PlusBillingRow,
} from './billing.repository.server'
import { orderConfirmationEmail } from './order-email'
import { plusPriceText } from './price-text'
import { chooseSubscription, givesPlus, withdrawalOpen } from './state'

/** What reading and saving a customer's state needs: no signed-in user. */
export interface SyncDeps {
  billing: Billing
  subscriptions: BillingRepository
  users: Pick<UserRepository, 'accountFor'>
  sendEmail: SendEmail
  /** Named in the order confirmation. */
  seller: Seller
  log: Logger
  /** The app's origin. */
  appUrl: string
  now: () => Date
}

export interface SubscriptionDeps extends Omit<SyncDeps, 'billing'> {
  /** The signed-in user. */
  userId: string
  email: string
  locale: Locale
  /** Undefined when there is no payment provider. */
  billing: Billing | undefined
  /** Whether a new purchase can be started (the context's `plusForSale`). */
  plusForSale: boolean
  plans: Pick<PlanRepository, 'hasPlus'>
  consumeLimit: (key: string, rule: LimitRule) => Promise<{ allowed: boolean }>
}

export const PURCHASE_LIMIT = {
  windowSeconds: 60 * 60,
  max: 10,
} as const satisfies LimitRule

/** Returns from the payment page and the management page read the state. */
export const REFRESH_LIMIT = {
  windowSeconds: 60 * 60,
  max: 20,
} as const satisfies LimitRule

type Refusal = Extract<
  AlertReason,
  | 'plus_not_for_sale'
  | 'plus_already_active'
  | 'limit_reached'
  | 'payment_unavailable'
>

export type PageResult =
  { ok: true; url: string } | { ok: false; reason: Refusal }

/** Logs a failed call to the provider; anything else is a bug and is thrown. */
function providerFailed(
  log: Logger,
  operation: string,
  error: unknown,
): { ok: false; reason: 'payment_unavailable' } {
  if (!(error instanceof BillingError)) {
    throw error
  }
  log.error(
    'plus.payment_provider_failed',
    { operation, failure: error.failure },
    error,
  )
  return { ok: false, reason: 'payment_unavailable' }
}

export type SyncOutcome =
  /** Saved, or an even newer reading was already there. */
  | 'synced'
  | 'unknown_customer'
  /** The state is saved, but the order confirmation wasn't sent. */
  | 'confirmation_failed'
  /** The state is saved; another call is sending the order confirmation. */
  | 'confirmation_pending'

/**
 * Reads the customer's subscriptions from the provider and saves what they
 * mean (design decision 5): the one way in for the webhook and the returns.
 * Throws a `BillingError` when they can't be read; nothing changes then.
 */
export async function syncSubscription(
  deps: SyncDeps,
  customerId: string,
): Promise<SyncOutcome> {
  const before = await deps.subscriptions.findByCustomer(customerId)
  if (!before) {
    return 'unknown_customer'
  }
  const { userId } = before
  const startedAt = deps.now()
  const { chosen, doubled } = chooseSubscription(
    await deps.billing.subscriptions(customerId),
  )
  if (doubled) {
    // The operator refunds one of them.
    deps.log.error('plus.double_subscription', { userId, customerId })
  }
  const saved = await deps.subscriptions.sync(
    userId,
    { subscription: chosen, startedAt },
    deps.now(),
  )
  if (saved && chosen) {
    logTransition(deps.log, before, chosen)
  }
  return confirmOrder(deps, userId)
}

function logTransition(
  log: Logger,
  before: PlusBillingRow,
  after: { id: string; status: string },
): void {
  const fields = { userId: before.userId, subscriptionId: after.id }
  const had = givesPlus(before.status)
  const has = givesPlus(after.status)
  if (has && (!had || before.subscriptionId !== after.id)) {
    log.info('plus.subscription_started', fields)
  } else if (had && !has) {
    log.info('plus.subscription_ended', fields)
  }
  if (after.status === 'past_due' && before.status !== 'past_due') {
    log.info('plus.payment_failed', fields)
  }
}

/**
 * Sends the order confirmation of a subscription once: claimed first, given
 * back when sending fails (design decision 8). Plus is saved before this. A
 * claim another call holds isn't known to be sent yet.
 */
async function confirmOrder(
  deps: SyncDeps,
  userId: string,
): Promise<Exclude<SyncOutcome, 'unknown_customer'>> {
  const row = await deps.subscriptions.findByUser(userId)
  if (
    !row?.subscriptionId ||
    !row.interval ||
    row.amount === null ||
    !row.startedAt ||
    !row.periodEnd ||
    !givesPlus(row.status) ||
    (row.confirmedSubscriptionId === row.subscriptionId &&
      row.confirmationClaimedAt === null)
  ) {
    return 'synced'
  }
  const account = await deps.users.accountFor(userId)
  if (!account) {
    return 'synced'
  }
  const claimedAt = deps.now()
  if (
    !(await deps.subscriptions.claimConfirmation(
      userId,
      row.subscriptionId,
      claimedAt,
    ))
  ) {
    return 'confirmation_pending'
  }
  try {
    await deps.sendEmail(
      orderConfirmationEmail({
        to: account.email,
        locale: isLocale(account.locale) ? account.locale : baseLocale,
        appUrl: deps.appUrl,
        seller: deps.seller,
        subscriptionId: row.subscriptionId,
        interval: row.interval,
        amount: row.amount,
        startedAt: row.startedAt,
        renewsAt: row.periodEnd,
      }),
    )
  } catch (error) {
    await deps.subscriptions.releaseConfirmation(
      userId,
      row.subscriptionId,
      claimedAt,
    )
    deps.log.error('plus.confirmation_failed', { userId }, error)
    return 'confirmation_failed'
  }
  await deps.subscriptions.markConfirmed(userId, row.subscriptionId)
  return 'synced'
}

/**
 * Opens the provider's payment page for the interval's price. A customer's
 * state is read first, so a payment whose event hasn't arrived isn't made
 * twice.
 */
export async function startPurchase(
  deps: SubscriptionDeps,
  interval: PlusInterval,
): Promise<PageResult> {
  const refuse = (reason: Refusal): PageResult => {
    deps.log.warn('plus.purchase_refused', { reason })
    return { ok: false, reason }
  }
  const { billing, userId, locale } = deps
  if (!billing || !deps.plusForSale) {
    return refuse('plus_not_for_sale')
  }
  if (await deps.plans.hasPlus(userId)) {
    return refuse('plus_already_active')
  }
  const limit = await deps.consumeLimit(
    `plus-purchase:${userId}`,
    PURCHASE_LIMIT,
  )
  if (!limit.allowed) {
    return refuse('limit_reached')
  }
  try {
    let row = await deps.subscriptions.findByUser(userId)
    if (row) {
      await syncSubscription({ ...deps, billing }, row.customerId)
      if (await deps.plans.hasPlus(userId)) {
        return refuse('plus_already_active')
      }
    } else {
      const { customerId } = await billing.createCustomer({
        userId,
        email: deps.email,
        locale,
      })
      row = await deps.subscriptions.storeCustomer(userId, customerId)
    }
    const { url } = await billing.openCheckout({
      customerId: row.customerId,
      interval,
      locale,
      successUrl: new URL('/plus/ready', deps.appUrl).href,
      cancelUrl: new URL('/plus', deps.appUrl).href,
      submitMessage: m.plus_checkout_terms(
        { price: plusPriceText(plusPrice(interval), interval, locale) },
        { locale },
      ),
    })
    deps.log.info('plus.purchase_started', { interval })
    return { ok: true, url }
  } catch (error) {
    return providerFailed(deps.log, 'start_purchase', error)
  }
}

/** Opens the provider's page for the card, the receipts and the ending. */
export function openManagement(deps: SubscriptionDeps): Promise<PageResult> {
  return openPortal(deps, 'open_management')
}

/** Opens the provider's page for ending the subscription, and nothing else. */
export function openEnding(deps: SubscriptionDeps): Promise<PageResult> {
  return openPortal(deps, 'open_ending')
}

async function openPortal(
  deps: SubscriptionDeps,
  operation: 'open_management' | 'open_ending',
): Promise<PageResult> {
  if (!deps.billing) {
    return { ok: false, reason: 'plus_not_for_sale' }
  }
  // The user's own row: another's customer can't be asked for.
  const row = await deps.subscriptions.findByUser(deps.userId)
  if (!row?.subscriptionId) {
    throw new Error('The user has no subscription to manage')
  }
  try {
    const { url } = await deps.billing.openPortal({
      customerId: row.customerId,
      locale: deps.locale,
      returnUrl: new URL('/account?subscription=updated', deps.appUrl).href,
      endSubscriptionId:
        operation === 'open_ending' ? row.subscriptionId : undefined,
    })
    return { ok: true, url }
  } catch (error) {
    return providerFailed(deps.log, operation, error)
  }
}

export type RefreshResult =
  | { ok: true }
  | {
      ok: false
      reason: Extract<Refusal, 'limit_reached' | 'payment_unavailable'>
    }

/** Reads the user's state again when they return from the provider's pages. */
export async function refreshSubscription(
  deps: SubscriptionDeps,
): Promise<RefreshResult> {
  const { billing } = deps
  const row = billing && (await deps.subscriptions.findByUser(deps.userId))
  if (!billing || !row) {
    return { ok: true }
  }
  const limit = await deps.consumeLimit(
    `plus-refresh:${deps.userId}`,
    REFRESH_LIMIT,
  )
  if (!limit.allowed) {
    deps.log.warn('plus.refresh_limit_reached')
    return { ok: false, reason: 'limit_reached' }
  }
  try {
    // A confirmation that failed is sent with the provider's next event.
    await syncSubscription({ ...deps, billing }, row.customerId)
    return { ok: true }
  } catch (error) {
    return providerFailed(deps.log, 'refresh', error)
  }
}

/** A paid subscription as the pages show it; dates are Finland's. */
export interface SubscriptionView {
  interval: PlusInterval
  /** In cents, as bought. */
  amount: number
  startedOn: IsoDate
  renewsOn: IsoDate
  /** The last day of Plus, when the user has ended the subscription. */
  endsOn: IsoDate | null
  paymentFailed: boolean
  canWithdraw: boolean
}

export interface SubscriptionState {
  /** Whether a new purchase can be started. */
  forSale: boolean
  hasPlus: boolean
  /** The subscription that gives Plus; null for the rest. */
  subscription: SubscriptionView | null
  /** A first payment was started and isn't confirmed yet. */
  confirming: boolean
}

export async function getSubscription(
  deps: Pick<
    SubscriptionDeps,
    'userId' | 'billing' | 'plusForSale' | 'subscriptions' | 'plans' | 'now'
  >,
): Promise<SubscriptionState> {
  const [hasPlus, row] = await Promise.all([
    deps.plans.hasPlus(deps.userId),
    deps.billing ? deps.subscriptions.findByUser(deps.userId) : undefined,
  ])
  return {
    forSale: deps.billing !== undefined && deps.plusForSale,
    hasPlus,
    subscription: row ? subscriptionView(row, deps.now()) : null,
    confirming: !hasPlus && row?.status === 'incomplete',
  }
}

export function subscriptionView(
  row: PlusBillingRow,
  now: Date,
): SubscriptionView | null {
  const { interval, amount, startedAt, periodEnd, endsAt } = row
  if (
    !givesPlus(row.status) ||
    !interval ||
    amount === null ||
    !startedAt ||
    !periodEnd
  ) {
    return null
  }
  return {
    interval,
    amount,
    startedOn: isoDateInFinland(startedAt),
    renewsOn: isoDateInFinland(periodEnd),
    endsOn: endsAt && isoDateInFinland(endsAt),
    paymentFailed: row.status === 'past_due',
    canWithdraw: row.withdrawnAt === null && withdrawalOpen(startedAt, now),
  }
}
