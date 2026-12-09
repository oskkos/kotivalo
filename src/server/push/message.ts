// Sending a Web Push message, independent of how (CLAUDE.md, "Cloudflare
// stays inside src/server/platform/"): the same shape as `server/email/`.
// Features build a payload and send it with the request context's `sendPush`;
// the implementation behind it is chosen in src/server/platform/.
import type { SubscriptionKeys } from './encrypt'

export interface PushTarget extends SubscriptionKeys {
  /** The push service's URL for this browser. */
  endpoint: string
}

export interface PushMessage {
  to: PushTarget
  /** What the service worker receives, as JSON text. */
  payload: string
  /** How long the push service holds an undelivered message. */
  ttlSeconds: number
  /** A newer message with the same topic replaces an undelivered one. */
  topic: string
  urgency: 'very-low' | 'low' | 'normal' | 'high'
}

export type SendPush = (message: PushMessage) => Promise<void>

/**
 * Why a send failed:
 * - `gone`: the push service says the subscription no longer exists (404,
 *   410), or its keys can't be encrypted for: delete it.
 * - `rate_limited`: too many requests (429); may succeed later.
 * - `unavailable`: the push service failed or could not be reached (5xx,
 *   network).
 * - `rejected`: it refused the message (400, 413, or an endpoint that isn't a
 *   known push service): a bug or a payload too big; retrying won't help.
 * - `unauthorized`: it refused our identity (401, 403): the VAPID key is
 *   wrong or missing.
 */
export type PushFailure =
  'gone' | 'rate_limited' | 'unavailable' | 'rejected' | 'unauthorized'

export class PushError extends Error {
  override name = 'PushError'

  constructor(
    readonly failure: PushFailure,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options)
  }
}

/** The failure a push service's response status means. */
export function failureOfStatus(status: number): PushFailure {
  if (status === 404 || status === 410) {
    return 'gone'
  }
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
