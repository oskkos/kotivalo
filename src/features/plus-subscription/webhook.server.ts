// POST /api/stripe/webhook (openspec: plus-subscription, "Plus follows the
// paid subscription" and "A refund that fails later"): an event only says
// whose state, or which refund, to read.
import { BillingError } from '#/server/billing/billing'
import { readAtMost } from '#/server/platform/body.server'
import { syncSubscription, type SyncDeps } from './subscription.server'

/** The largest event read; the provider's are a few kilobytes. */
export const MAX_EVENT_BYTES = 512 * 1024

const answer = (status: number) => new Response(null, { status })

export async function webhookResponse(
  request: Request,
  deps: Omit<SyncDeps, 'billing'> & {
    billing: SyncDeps['billing'] | undefined
  },
): Promise<Response> {
  const { billing, log } = deps
  if (!billing) {
    return answer(404)
  }
  const bytes = await readAtMost(request, MAX_EVENT_BYTES)
  if (!bytes) {
    log.warn('plus.event_refused', { reason: 'too_large' })
    return answer(400)
  }
  const event = await billing.subjectOfEvent(
    new TextDecoder().decode(bytes),
    request.headers.get('stripe-signature'),
  )
  if (!event.ok) {
    if (event.reason === 'no_subject') {
      return answer(200)
    }
    log.warn('plus.event_refused', { reason: event.reason })
    return answer(400)
  }
  const { subject } = event
  try {
    if (subject.kind === 'refund') {
      await checkRefund({ ...deps, billing }, subject.refundId)
      return answer(200)
    }
    const outcome = await syncSubscription(
      { ...deps, billing },
      subject.customerId,
    )
    // Anything but a 2xx makes the provider deliver the event again. 409, not
    // 500, for an overlap with another call: a 5xx raises an alert.
    if (outcome === 'confirmation_pending') {
      return answer(409)
    }
    return answer(outcome === 'confirmation_failed' ? 500 : 200)
  } catch (error) {
    if (!(error instanceof BillingError)) {
      throw error
    }
    log.error(
      'plus.payment_provider_failed',
      { operation: 'webhook', failure: error.failure },
      error,
    )
    return answer(500)
  }
}

/**
 * A refund accepted earlier may have failed since, so the user is still owed
 * the money. The alert needs no stored row: they may have deleted the account.
 */
async function checkRefund(
  deps: Pick<SyncDeps, 'billing' | 'subscriptions' | 'log'>,
  refundId: string,
): Promise<void> {
  const { status, subscriptionId } = await deps.billing.refund(refundId)
  if (status !== 'failed' && status !== 'canceled') {
    return
  }
  deps.log.error('plus.refund_failed', { refundId })
  if (subscriptionId !== undefined) {
    await deps.subscriptions.markRefundFailed(subscriptionId)
  }
}
