// Signing in with an emailed code: the logic behind the server functions in
// functions.ts, with its dependencies passed in so Workers tests can drive it
// (spec: openspec/changes/add-email-sign-in/specs/authentication/spec.md).
import type { ColorScheme } from '#/lib/color-scheme'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import type { Locale } from '#/paraglide/runtime.js'
import type { Auth } from '#/server/auth/auth'
import type { LimitRule } from '#/server/platform/limits.server'
import { EmailError, type SendEmail } from '#/server/email/email'
import type { Logger } from '#/server/log/log'
import type { PushSubscriptionRepository } from '#/features/reminders/push-subscription.repository.server'
import { signInCodeEmail } from './sign-in-email'
import type { UserRepository } from './user.repository.server'

export interface SignInDeps {
  auth: Auth
  sendEmail: SendEmail
  log: Logger
  /** Counts a request against a key; see platform/limits.server.ts. */
  consumeLimit: (key: string, rule: LimitRule) => Promise<{ allowed: boolean }>
  clientIp: string
  /** The language the request resolved to: for new accounts and their email. */
  requestLocale: Locale
  /** The app's origin, for the logo in the email. */
  appUrl: string
  users: UserRepository
  /** This browser's push reminders, removed when another account signs in. */
  pushSubscriptions: PushSubscriptionRepository
  now: () => Date
}

/** Each code request sends an email; Resend's free plan allows 100 a day. */
export const CODE_REQUEST_LIMITS = {
  perIp: { windowSeconds: 60, max: 3 },
  perEmail: { windowSeconds: 60 * 60, max: 5 },
} as const satisfies Record<string, LimitRule>

export type RequestCodeResult =
  { ok: true } | { ok: false; reason: AlertReason }

/** The browser's push subscription, as `PushSubscription.toJSON()` gives it. */
export interface BrowserPush {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

export type VerifyCodeResult =
  | {
      ok: true
      locale: Locale
      colorScheme: ColorScheme
      /**
       * Given with the browser's push endpoint: whether its subscription is
       * the signed-in user's. If not, the page unsubscribes the browser.
       */
      pushKept?: boolean
    }
  | { ok: false; reason: FieldReason | AlertReason }

export const EMAIL_REASONS = {
  quota: 'email_quota',
  rate_limited: 'email_busy',
  rejected: 'email_failed',
  unavailable: 'email_failed',
} as const satisfies Record<EmailError['failure'], AlertReason>

/** A key without the address in it: the table keeps no email addresses. */
export async function emailKey(email: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(email),
  )
  const hex = [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  return `otp-email:${hex}`
}

/**
 * `email` is already validated and normalised (schemas.ts). `chosenLocale`
 * is the language the user chose on the sign-in page in this tab, if any:
 * the email is in it, not in the account's stored language.
 */
export async function requestCode(
  deps: SignInDeps,
  email: string,
  chosenLocale?: Locale,
): Promise<RequestCodeResult> {
  const { perIp, perEmail } = CODE_REQUEST_LIMITS
  if (!(await deps.consumeLimit(`otp-ip:${deps.clientIp}`, perIp)).allowed) {
    deps.log.warn('authentication.limit_reached', { limit: 'ip' })
    return { ok: false, reason: 'limit_reached' }
  }
  if (!(await deps.consumeLimit(await emailKey(email), perEmail)).allowed) {
    deps.log.warn('authentication.limit_reached', { limit: 'email' })
    return { ok: false, reason: 'limit_reached' }
  }

  const code = await deps.auth.createSignInCode(email)
  const locale =
    chosenLocale ?? (await deps.auth.findLocale(email)) ?? deps.requestLocale
  try {
    await deps.sendEmail(
      signInCodeEmail({ to: email, code, locale, appUrl: deps.appUrl }),
    )
  } catch (error) {
    if (error instanceof EmailError) {
      deps.log.error(
        'authentication.code_email_failed',
        { failure: error.failure },
        error,
      )
      return { ok: false, reason: EMAIL_REASONS[error.failure] }
    }
    throw error
  }
  deps.log.info('authentication.code_requested', { locale })
  return { ok: true }
}

/**
 * Signs in, creating the account for a new address. A language the user
 * chose on the sign-in page (`chosenLocale`) becomes the account's language,
 * also for an existing account; without a choice the stored one stays
 * (spec: "Choosing the language before sign-in"). Returns the account's
 * language, which the caller stores in the language cookie.
 */
export async function verifyCode(
  deps: SignInDeps,
  email: string,
  code: string,
  chosenLocale?: Locale,
  push?: BrowserPush,
): Promise<VerifyCodeResult> {
  const result = await deps.auth.signInWithCode(
    email,
    code,
    chosenLocale ?? deps.requestLocale,
  )
  if (!result.ok) {
    deps.log.info('authentication.sign_in_refused', { reason: result.failure })
    return { ok: false, reason: result.failure }
  }
  // The user id is on the line through the log context.
  deps.log.info('authentication.signed_in')
  const { id, locale, colorScheme } = result.user
  const kept =
    push === undefined ? {} : { pushKept: await keepPushOf(deps, id, push) }
  if (chosenLocale === undefined || chosenLocale === locale) {
    return { ok: true, locale, colorScheme, ...kept }
  }
  await deps.users.setLocale(id, chosenLocale, deps.now())
  deps.log.info('authentication.locale_changed', {
    locale: chosenLocale,
    source: 'sign_in',
  })
  return { ok: true, locale: chosenLocale, colorScheme, ...kept }
}

/**
 * A shared device (openspec: reminders, "Push reminders on a shared
 * device"): the browser's subscription of another account is removed, so
 * the new user never sees the previous one's notifications. Whether the
 * subscription is the signed-in user's.
 */
async function keepPushOf(
  deps: SignInDeps,
  userId: string,
  push: BrowserPush,
): Promise<boolean> {
  const subscription = {
    endpoint: push.endpoint,
    p256dh: push.keys.p256dh,
    auth: push.keys.auth,
  }
  if (await deps.pushSubscriptions.removeOfOthers(userId, subscription)) {
    deps.log.info('reminders.push_unsubscribed', { reason: 'other_account' })
  }
  return (await deps.pushSubscriptions.ownerOf(push.endpoint)) === userId
}

/** What signing out needs. */
export interface SignOutDeps {
  auth: Auth
  log: Logger
  pushSubscriptions: PushSubscriptionRepository
}

/**
 * Ends the session, first removing this browser's push subscription of the
 * user's in the same request, so a lost connection can't leave it behind.
 */
export async function signOutUser(
  deps: SignOutDeps,
  pushEndpoint?: string,
): Promise<void> {
  // Reading the session first puts the user id on the line.
  const session = await deps.auth.getSession()
  if (!session) {
    return
  }
  if (
    pushEndpoint !== undefined &&
    (await deps.pushSubscriptions.remove(session.user.id, pushEndpoint))
  ) {
    deps.log.info('reminders.push_unsubscribed', { reason: 'signed_out' })
  }
  await deps.auth.signOut()
  deps.log.info('authentication.signed_out')
}
