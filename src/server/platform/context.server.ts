import { env, waitUntil } from 'cloudflare:workers'
import { getRequest } from '@tanstack/react-start/server'
import { sellerFrom, type Seller } from '#/lib/seller'
import type { Ai } from '#/server/ai/ai'
import type { Auth } from '#/server/auth/auth'
import type { Billing } from '#/server/billing/billing'
import type { SendEmail } from '#/server/email/email'
import type { FileStorage } from '#/server/files/storage'
import type { IndexSource } from '#/server/index-figures/index-figures'
import type { Logger } from '#/server/log/log'
import type { SendPush } from '#/server/push/message'
import type { Seal } from '#/server/seal/seal'
import { createAi } from './ai.server'
import { createAuth } from './auth.server'
import { createBilling, plusSalesOpen } from './billing.server'
import { createDb, type Db } from './db.server'
import { createIndexSource } from './index-source.server'
import { createSendEmail, testHooksOpen } from './mailer.server'
import { createSendPush } from './push.server'
import { createDemoAuth } from './demo-auth.server'
import { demoTag, isDemo } from './demo.server'
import { readOnlyBucket, readOnlyD1 } from './read-only.server'
import { createSeal } from './seal.server'
import { withSharedSession } from './shared-session.server'
import { createR2Storage } from './storage.server'
import { createRequestLogger } from './version.server'

/** What server code receives instead of Cloudflare bindings. */
export interface RequestContext {
  db: Db
  /** Sends one email; see src/server/email/email.ts. */
  sendEmail: SendEmail
  /** Web Push; see src/server/push/message.ts. */
  push: {
    /** The VAPID public key the browser subscribes with (base64url). */
    publicKey: string
    /** The sender; throws when the environment lacks its key. */
    createSend(): SendPush
  }
  /** Private files; see src/server/files/storage.ts. */
  storage: FileStorage
  /** Structured logs; see src/server/log/log.ts. */
  log: Logger
  /**
   * Sign-in and sessions for the current request; see
   * src/server/auth/auth.ts. Created on first use. A GET request reads the
   * session once, however many contexts ask for it (shared-session.server.ts).
   */
  readonly auth: Auth
  /**
   * The payment provider, created on first use; `undefined` when there is none
   * (`PAYMENTS` is `off`, or the fake with `x-test-payments: off`). See
   * src/server/billing/billing.ts.
   */
  readonly billing: Billing | undefined
  /**
   * Whether a new purchase of Plus can be started: there is a provider and
   * `PLUS_SALES` is `open` (the fake also obeys `x-test-sales: closed`).
   * Managing, withdrawing and the provider's events ask `billing`, not this.
   */
  readonly plusForSale: boolean
  /** Who sells Kotivalo Plus, with this deployment's address and phone number. */
  readonly seller: Seller
  /**
   * The AI provider, created on first use; `undefined` when AI is off
   * (`AI_PROVIDER` is `off`). See src/server/ai/ai.ts.
   */
  readonly ai: Ai | undefined
  /**
   * The cost-of-living index's figures, created on first use; see
   * src/server/index-figures/index-figures.ts. Only the `fixed` source obeys
   * the test header `x-test-index: fail`, and only where the test hooks are
   * open.
   */
  readonly indexSource: IndexSource
  /**
   * Text only this server can have made, signed with a key derived from
   * `BETTER_AUTH_SECRET`; created on first use. See src/server/seal/seal.ts.
   */
  readonly seal: Seal
  /** The client's IP address, for abuse limits; "unknown" without one. */
  clientIp(): string
  /**
   * Lets work finish after the response has been sent, so it doesn't slow
   * the request down (a push notification, say). The work still counts
   * against the same invocation's CPU and D1 limits, and nothing retries it:
   * the promise must catch its own failures, because nobody awaits it.
   */
  afterResponse(promise: Promise<unknown>): void
}

/**
 * Builds the context for the current request. Bindings exist only while a
 * request is handled, so call this per request, never at module scope.
 */
export function getRequestContext(): RequestContext {
  // The demo can only read: nothing of one visitor's reaches the next.
  let db: Db | undefined
  const requestDb = () =>
    (db ??= createDb(isDemo() ? readOnlyD1(env.DB) : env.DB))
  let storage: FileStorage | undefined
  const log = createRequestLogger()
  let auth: Auth | undefined
  let billing: { provider: Billing | undefined } | undefined
  let ai: { provider: Ai | undefined } | undefined
  let indexSource: IndexSource | undefined
  let seal: Seal | undefined
  return {
    get db() {
      return requestDb()
    },
    sendEmail: createSendEmail(env, log),
    push: {
      publicKey: env.VAPID_PUBLIC_KEY,
      createSend: () => createSendPush(env, log),
    },
    get storage() {
      storage ??= createR2Storage(
        isDemo() ? readOnlyBucket(env.FILES) : env.FILES,
      )
      return storage
    },
    log,
    get auth() {
      auth ??= withSharedSession(
        createRequestAuth(requestDb(), log),
        getRequest(),
      )
      return auth
    },
    get billing() {
      billing ??= { provider: createRequestBilling() }
      return billing.provider
    },
    get plusForSale() {
      const open = plusSalesOpen(env, {
        closed: getRequest().headers.get('x-test-sales') === 'closed',
      })
      return open && this.billing !== undefined
    },
    seller: sellerFrom(env),
    get ai() {
      ai ??= {
        provider: createAi(
          {
            AI_PROVIDER: env.AI_PROVIDER,
            MISTRAL_API_KEY: env.MISTRAL_API_KEY,
          },
          {
            log,
            // Only the capture reads it.
            scenario: getRequest().headers.get('x-test-reading'),
            questionScenario: getRequest().headers.get('x-test-question'),
          },
        ),
      }
      return ai.provider
    },
    get indexSource() {
      indexSource ??= createIndexSource(env, {
        failing:
          testHooksOpen(env) &&
          getRequest().headers.get('x-test-index') === 'fail',
      })
      return indexSource
    },
    get seal() {
      seal ??= createSeal(requireSecret(env.BETTER_AUTH_SECRET))
      return seal
    },
    clientIp: () => clientIp(getRequest().headers, testHooksOpen(env)),
    afterResponse: (promise) => {
      waitUntil(promise)
    },
  }
}

/** The demo's two people by their cookie, elsewhere signing in. */
function createRequestAuth(db: Db, log: Logger): Auth {
  const headers = () => getRequest().headers
  const tag = demoTag(env, headers())
  if (tag !== undefined) {
    return createDemoAuth({ db, tag, headers })
  }
  return createAuth({
    db,
    secret: requireSecret(env.BETTER_AUTH_SECRET),
    baseURL: new URL(getRequest().url).origin,
    headers,
    log,
  })
}

function requireSecret(secret: string | undefined): string {
  if (!secret) {
    throw new Error(
      'BETTER_AUTH_SECRET is not set: wrangler secret put BETTER_AUTH_SECRET',
    )
  }
  return secret
}

/**
 * Cloudflare sets cf-connecting-ip and clients can't override it. Only where the
 * test hooks are open (local runs, tests and staging, never production) may a
 * test choose its address with x-test-client-ip, so each Playwright test gets
 * its own limits.
 */
export function clientIp(headers: Headers, hooksOpen: boolean): string {
  const testIp = hooksOpen ? headers.get('x-test-client-ip') : null
  return testIp ?? headers.get('cf-connecting-ip') ?? 'unknown'
}

/**
 * The payment provider of the current request. The fake alone honours
 * `x-test-payments: off`, which closes selling for that request (the user
 * guide's capture and the closed scenarios of the browser tests).
 */
function createRequestBilling(): Billing | undefined {
  return createBilling(
    {
      PAYMENTS: env.PAYMENTS,
      APP_ENVIRONMENT: env.APP_ENVIRONMENT,
      STRIPE_PRODUCT_ID: env.STRIPE_PRODUCT_ID,
      STRIPE_SECRET_KEY: env.STRIPE_SECRET_KEY,
      // Only production receives webhooks, so only it has this secret.
      STRIPE_WEBHOOK_SECRET: env.STRIPE_WEBHOOK_SECRET,
    },
    { closed: getRequest().headers.get('x-test-payments') === 'off' },
  )
}
