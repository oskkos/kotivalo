// The push senders behind sendPush() (src/server/push/message.ts):
// - webpush: encrypts the payload (RFC 8291) and POSTs it to the browser's
//   push service with a VAPID token (RFC 8292), for deployed environments
// - capture: keeps the plaintext in memory, for local development and tests,
//   so they never call a push service
// - off: the open demo sends no push, so a send is a failure
// PUSH_TRANSPORT in wrangler.jsonc picks one, as EMAIL_TRANSPORT does.
import type { Logger } from '#/server/log/log'
import { encryptPayload, wellFormedKeys } from '#/server/push/encrypt'
import {
  failureOfStatus,
  PushError,
  type PushMessage,
  type SendPush,
} from '#/server/push/message'
import { pushServiceOf } from '#/server/push/services'
import {
  importVapidKey,
  vapidAuthorization,
  vapidToken,
  VAPID_TOKEN_SECONDS,
  type VapidKeys,
} from '#/server/push/vapid'

export function createWebPushSender(options: {
  keys: VapidKeys
  /** The app's URL, the token's subject. */
  subject: string
  fetch?: typeof fetch
  now?: () => Date
}): SendPush {
  // Called through a closure: Workers throws "Illegal invocation" when the
  // global fetch is called detached from its receiver.
  const doFetch =
    options.fetch ??
    ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init))
  const now = options.now ?? (() => new Date())
  let signingKey: Promise<CryptoKey> | undefined
  // One token per push service for the sender's life (a run), not per message.
  const tokens = new Map<string, Promise<string>>()

  const tokenFor = (audience: string) => {
    let token = tokens.get(audience)
    if (token === undefined) {
      signingKey ??= importVapidKey(options.keys)
      token = signingKey.then((key) =>
        vapidToken(
          {
            audience,
            subject: options.subject,
            expiresAt: Math.floor(now().getTime() / 1000) + VAPID_TOKEN_SECONDS,
          },
          key,
        ),
      )
      tokens.set(audience, token)
    }
    return token
  }

  return async (message: PushMessage) => {
    const audience = pushServiceOf(message.to.endpoint)
    if (audience === undefined) {
      throw new PushError(
        'rejected',
        'The endpoint is not a known push service',
      )
    }
    const unusable = (cause?: unknown) =>
      // Keys that are no browser's never work: the device is as good as gone.
      new PushError('gone', 'The subscription keys are not usable', { cause })
    if (!wellFormedKeys(message.to)) {
      throw unusable()
    }
    let body: Uint8Array<ArrayBuffer>
    try {
      body = await encryptPayload(
        new TextEncoder().encode(message.payload),
        message.to,
      )
    } catch (cause) {
      if (cause instanceof RangeError) {
        // The payload is too long: our bug, not the device's.
        throw cause
      }
      // A well-formed key that is no point on the curve.
      throw unusable(cause)
    }
    const token = await tokenFor(audience)
    let response: Response
    try {
      response = await doFetch(message.to.endpoint, {
        method: 'POST',
        headers: {
          Authorization: vapidAuthorization(token, options.keys.publicKey),
          'Content-Encoding': 'aes128gcm',
          'Content-Type': 'application/octet-stream',
          TTL: String(message.ttlSeconds),
          Topic: message.topic,
          Urgency: message.urgency,
        },
        body,
      })
    } catch (cause) {
      throw new PushError('unavailable', 'Could not reach the push service', {
        cause,
      })
    }
    if (response.ok) {
      return
    }
    // The endpoint is left out of the error on purpose: errors end up in logs.
    throw new PushError(
      failureOfStatus(response.status),
      `The push service responded ${String(response.status)}`,
    )
  }
}

/** A message kept by a capture sender. */
export interface CapturedPush {
  endpoint: string
  /** The payload as the service worker would receive it, parsed. */
  payload: unknown
}

/** Messages sent through capture senders in this isolate, oldest first. */
const captured: CapturedPush[] = []

export function createCapturePushSender(log?: Logger): SendPush {
  return (message) =>
    new Promise((resolve) => {
      captured.push({
        endpoint: message.to.endpoint,
        payload: JSON.parse(message.payload) as unknown,
      })
      log?.debug('push.captured', {})
      resolve()
    })
}

/** For tests: the captured messages, and a way to start from none. */
export const capturedPushes = {
  all: (): readonly CapturedPush[] => [...captured],
  to: (endpoints: readonly string[]): CapturedPush[] =>
    captured.filter((push) => endpoints.includes(push.endpoint)),
  clear: (): void => {
    captured.length = 0
  },
}

export interface PushEnv {
  PUSH_TRANSPORT: string
  VAPID_PUBLIC_KEY: string
  VAPID_PRIVATE_KEY?: string
  APP_URL: string
}

/** True when push messages are kept in memory: local runs and tests. */
export function isCapturingPush(env: Pick<PushEnv, 'PUSH_TRANSPORT'>): boolean {
  return env.PUSH_TRANSPORT === 'capture'
}

/** The sender for this environment. Misconfiguration fails loudly. */
export function createSendPush(env: PushEnv, log?: Logger): SendPush {
  switch (env.PUSH_TRANSPORT) {
    case 'webpush': {
      if (!env.VAPID_PRIVATE_KEY) {
        throw new Error(
          'PUSH_TRANSPORT is "webpush" but VAPID_PRIVATE_KEY is not set',
        )
      }
      return createWebPushSender({
        keys: {
          publicKey: env.VAPID_PUBLIC_KEY,
          privateKey: env.VAPID_PRIVATE_KEY,
        },
        subject: env.APP_URL,
      })
    }
    case 'capture':
      return createCapturePushSender(log)
    case 'off':
      return () =>
        Promise.reject(new PushError('unavailable', 'PUSH_TRANSPORT is "off"'))
    default:
      throw new Error(`Unknown PUSH_TRANSPORT "${env.PUSH_TRANSPORT}"`)
  }
}
