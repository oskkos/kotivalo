// What the account's own changes do at the payment provider (openspec:
// plus-subscription): deleting the account ends the subscription, and a new
// email address goes to the customer.
import { BillingError, type Billing } from '#/server/billing/billing'
import type { Logger } from '#/server/log/log'
import type { BillingRepository } from './billing.repository.server'
import { givesPlus } from './state'

export interface AccountBillingDeps {
  userId: string
  /** Undefined when there is no payment provider. */
  billing: Billing | undefined
  subscriptions: BillingRepository
  log: Logger
}

const OVER = new Set(['canceled', 'incomplete_expired'])

/**
 * Ends the user's subscriptions at once, before the account is deleted: a
 * person without an account could not end them. Read from the provider, so one
 * the app hasn't heard of ends too, and a payment page left open can't be
 * paid afterwards. Returns false when it couldn't be done.
 */
export async function endForDeletion(
  deps: AccountBillingDeps,
): Promise<boolean> {
  const { billing, userId, log } = deps
  const row = await deps.subscriptions.findByUser(userId)
  if (!row) {
    return true
  }
  if (!billing) {
    // Selling was closed under a subscriber: nothing here can end it.
    if (!givesPlus(row.status)) {
      return true
    }
    log.error('plus.end_for_deletion_failed', { failure: 'not_for_sale' })
    return false
  }
  try {
    // First, so a page paid at this moment is in the list that is ended.
    await billing.closeCheckouts(row.customerId)
    for (const { id, status } of await billing.subscriptions(row.customerId)) {
      if (!OVER.has(status)) {
        await billing.endNow(id)
        log.info('plus.subscription_ended', { subscriptionId: id })
      }
    }
    return true
  } catch (error) {
    if (!(error instanceof BillingError)) {
      throw error
    }
    log.error('plus.end_for_deletion_failed', { failure: error.failure }, error)
    return false
  }
}

/**
 * Gives the account's new address to the user's customer. Runs after the
 * response and never rejects: the account's own change stands.
 */
export async function updateCustomerEmail(
  deps: AccountBillingDeps,
  email: string,
): Promise<void> {
  try {
    const row = await deps.subscriptions.findByUser(deps.userId)
    if (row && deps.billing) {
      await deps.billing.updateCustomerEmail(row.customerId, email)
    }
  } catch (error) {
    deps.log.error('plus.customer_email_failed', {}, error)
  }
}
