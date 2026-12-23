// Withdrawing from the purchase of Kotivalo Plus (openspec:
// plus-subscription, "Withdrawing from the purchase"; design decision 7).
import { BillingError } from '#/server/billing/billing'
import type { AlertReason } from '#/lib/reasons'
import { givesPlus, withdrawalOpen } from './state'
import { syncSubscription, type SubscriptionDeps } from './subscription.server'
import { withdrawalEmail } from './withdrawal-email'

export type WithdrawalResult =
  /** The notice is recorded; `refunded` is false when the refund follows. */
  | { ok: true; refunded: boolean }
  | {
      ok: false
      reason: Extract<AlertReason, 'plus_not_for_sale' | 'withdrawal_closed'>
    }

/**
 * Records the notice first, because it counts when it is sent, then refunds
 * the payment, ends the subscription and Plus, and emails the confirmation. A
 * failure at the provider leaves the notice standing and raises an alert.
 */
export async function withdrawPurchase(
  deps: SubscriptionDeps,
  name: string,
): Promise<WithdrawalResult> {
  const { billing, userId, log } = deps
  const refuse = (
    reason: 'plus_not_for_sale' | 'withdrawal_closed',
  ): WithdrawalResult => {
    log.warn('plus.withdrawal_refused', { reason })
    return { ok: false, reason }
  }
  if (!billing) {
    return refuse('plus_not_for_sale')
  }
  const row = await deps.subscriptions.findByUser(userId)
  if (row?.withdrawnAt) {
    return { ok: true, refunded: row.refundedAt !== null }
  }
  const withdrawnAt = deps.now()
  if (
    !row?.subscriptionId ||
    !row.interval ||
    row.amount === null ||
    !row.startedAt ||
    !givesPlus(row.status) ||
    !withdrawalOpen(row.startedAt, withdrawnAt)
  ) {
    return refuse('withdrawal_closed')
  }
  const { subscriptionId, interval, amount, startedAt } = row
  if (
    !(await deps.subscriptions.claimWithdrawal(
      userId,
      subscriptionId,
      withdrawnAt,
    ))
  ) {
    // The same notice sent twice at once: the other call refunds and confirms.
    const now = await deps.subscriptions.findByUser(userId)
    return { ok: true, refunded: now?.refundedAt != null }
  }
  log.info('plus.purchase_withdrawn', { subscriptionId })

  let refunded = false
  try {
    await billing.refundAndEnd(subscriptionId)
    refunded = true
    await deps.subscriptions.markRefunded(userId, subscriptionId, deps.now())
    await syncSubscription({ ...deps, billing }, row.customerId)
  } catch (error) {
    if (!(error instanceof BillingError)) {
      throw error
    }
    // An operator finishes it (README, "Finishing a failed refund").
    log.error(
      refunded
        ? 'plus.payment_provider_failed'
        : 'plus.withdrawal_refund_failed',
      { operation: 'withdraw', subscriptionId, failure: error.failure },
      error,
    )
  } finally {
    // Also when something unexpected failed: the notice stands.
    await confirm()
  }
  return { ok: true, refunded }

  async function confirm(): Promise<void> {
    try {
      await deps.sendEmail(
        withdrawalEmail({
          to: deps.email,
          locale: deps.locale,
          appUrl: deps.appUrl,
          subscriptionId,
          name,
          interval,
          amount,
          startedAt,
          withdrawnAt,
        }),
      )
    } catch (error) {
      log.error('plus.withdrawal_email_failed', { subscriptionId }, error)
    }
  }
}
