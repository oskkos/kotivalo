// POST /api/stripe/webhook (openspec: plus-subscription, "Plus follows the
// paid subscription"): an event only says whose state to read.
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
  const event = await billing.customerOfEvent(
    new TextDecoder().decode(bytes),
    request.headers.get('stripe-signature'),
  )
  if (!event.ok) {
    if (event.reason === 'no_customer') {
      return answer(200)
    }
    log.warn('plus.event_refused', { reason: event.reason })
    return answer(400)
  }
  try {
    const outcome = await syncSubscription(
      { ...deps, billing },
      event.customerId,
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
