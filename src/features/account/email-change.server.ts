// Changing the account's email address (openspec: account-email): the logic
// behind the server functions in functions.ts, with its dependencies passed in
// so Workers tests can drive it. The steps keep no state on the server: the
// page sends the current address's code with each call and it is checked each
// time (design.md, decision 2).
import {
  CODE_REQUEST_LIMITS,
  EMAIL_REASONS,
  emailKey,
} from '#/features/authentication/sign-in.server'
import type { UserRepository } from '#/features/authentication/user.repository.server'
import { updateCustomerEmail } from '#/features/plus-subscription/account.server'
import type { BillingRepository } from '#/features/plus-subscription/billing.repository.server'
import type { PushSubscriptionRepository } from '#/features/reminders/push-subscription.repository.server'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import type { Locale } from '#/paraglide/runtime.js'
import type { Auth } from '#/server/auth/auth'
import type { Billing } from '#/server/billing/billing'
import { EmailError, type SendEmail } from '#/server/email/email'
import type { Logger } from '#/server/log/log'
import { atomicallyAll, type Db } from '#/server/platform/db.server'
import type { LimitRule } from '#/server/platform/limits.server'
import {
  currentAddressCodeEmail,
  emailChangedNoticeEmail,
  newAddressCodeEmail,
} from './email-change-email'

export interface EmailChangeDeps {
  userId: string
  /** The account's current address and language. */
  email: string
  locale: Locale
  /** The id of the session the change is made in; it stays signed in. */
  sessionId: string
  auth: Auth
  sendEmail: SendEmail
  log: Logger
  consumeLimit: (key: string, rule: LimitRule) => Promise<{ allowed: boolean }>
  /** The app's origin, for the logo in the email. */
  appUrl: string
  db: Db
  users: UserRepository
  pushSubscriptions: PushSubscriptionRepository
  /** Undefined when there is no payment provider. */
  billing: Billing | undefined
  subscriptions: BillingRepository
  /** Work that may finish after the response. */
  afterResponse: (promise: Promise<unknown>) => void
}

/** Codes an hour: to the current address, and to new addresses. */
export const EMAIL_CHANGE_LIMITS = {
  current: { windowSeconds: 60 * 60, max: 3 },
  newAddresses: { windowSeconds: 60 * 60, max: 5 },
} as const satisfies Record<string, LimitRule>

/** Which of the two codes a failure is about. */
export type EmailChangeCode = 'current' | 'new'

export type EmailChangeResult =
  | { ok: true }
  | {
      ok: false
      /** The code the failure is about, so the page knows which step to show. */
      code: EmailChangeCode
      reason: FieldReason | AlertReason
    }

const refuse = (
  deps: EmailChangeDeps,
  code: EmailChangeCode,
  reason: FieldReason | AlertReason,
): EmailChangeResult => {
  deps.log.info('account.email_change_refused', { code, reason })
  return { ok: false, code, reason }
}

/** Emails the current address a code that confirms the change. */
export async function requestCurrentCode(
  deps: EmailChangeDeps,
): Promise<EmailChangeResult> {
  const limit = await deps.consumeLimit(
    `email-change-code:${deps.userId}`,
    EMAIL_CHANGE_LIMITS.current,
  )
  if (!limit.allowed) {
    deps.log.warn('account.email_change_limit_reached', { code: 'current' })
    return { ok: false, code: 'current', reason: 'limit_reached' }
  }
  const code = await deps.auth.createEmailChangeCode(deps.email)
  return send(
    deps,
    'current',
    currentAddressCodeEmail({
      to: deps.email,
      code,
      locale: deps.locale,
      appUrl: deps.appUrl,
    }),
  )
}

/** Checks the current address's code, without using it up. */
export async function checkCurrentCode(
  deps: EmailChangeDeps,
  currentCode: string,
): Promise<EmailChangeResult> {
  const checked = await deps.auth.checkEmailChangeCode(deps.email, currentCode)
  return checked.ok ? { ok: true } : refuse(deps, 'current', checked.failure)
}

/**
 * Emails a code to the new address, once the current address's code is right.
 * It never looks up whether the address has an account.
 */
export async function requestNewCode(
  deps: EmailChangeDeps,
  currentCode: string,
  newEmail: string,
): Promise<EmailChangeResult> {
  const checked = await checkCurrentCode(deps, currentCode)
  if (!checked.ok) {
    return checked
  }
  if (newEmail === deps.email.toLowerCase()) {
    return refuse(deps, 'new', 'email_unchanged')
  }
  const own = await deps.consumeLimit(
    `email-change-new:${deps.userId}`,
    EMAIL_CHANGE_LIMITS.newAddresses,
  )
  const address = own.allowed
    ? await deps.consumeLimit(
        await emailKey(newEmail),
        CODE_REQUEST_LIMITS.perEmail,
      )
    : own
  if (!address.allowed) {
    deps.log.warn('account.email_change_limit_reached', { code: 'new' })
    return { ok: false, code: 'new', reason: 'limit_reached' }
  }
  const code = await deps.auth.createNewEmailCode(deps.userId, newEmail)
  return send(
    deps,
    'new',
    newAddressCodeEmail({
      to: newEmail,
      code,
      locale: deps.locale,
      appUrl: deps.appUrl,
    }),
  )
}

async function send(
  deps: EmailChangeDeps,
  code: EmailChangeCode,
  message: Parameters<SendEmail>[0],
): Promise<EmailChangeResult> {
  try {
    await deps.sendEmail(message)
  } catch (error) {
    if (error instanceof EmailError) {
      deps.log.error(
        'account.email_change_code_email_failed',
        { code, failure: error.failure },
        error,
      )
      return { ok: false, code, reason: EMAIL_REASONS[error.failure] }
    }
    throw error
  }
  deps.log.info('account.email_change_code_requested', { code })
  return { ok: true }
}

/**
 * Changes the address when both codes are right. Then, in a batch of its own,
 * ends the other sessions and devices' push subscriptions and removes the
 * codes; a failure there is logged and leaves the address changed. The
 * notice goes to the old address last.
 *
 * `pushEndpoint` is this browser's push subscription, which stays.
 */
export async function changeAccountEmail(
  deps: EmailChangeDeps,
  input: {
    currentCode: string
    newEmail: string
    newCode: string
    pushEndpoint?: string
  },
): Promise<EmailChangeResult> {
  const { currentCode, newEmail, newCode, pushEndpoint } = input
  const checked = await checkCurrentCode(deps, currentCode)
  if (!checked.ok) {
    return checked
  }
  if (newEmail === deps.email.toLowerCase()) {
    return refuse(deps, 'new', 'email_unchanged')
  }
  const changed = await deps.auth.changeEmail(newEmail, newCode)
  if (!changed.ok) {
    return refuse(deps, 'new', changed.failure)
  }
  deps.log.info('account.email_changed')
  // Receipts and notices of a failed payment go to the new address.
  deps.afterResponse(updateCustomerEmail(deps, newEmail))

  try {
    await atomicallyAll(deps.db, [
      deps.pushSubscriptions.removeOthersStatement(deps.userId, pushEndpoint),
      ...deps.users.afterEmailChangeStatements(
        deps.userId,
        deps.sessionId,
        deps.auth.codeIdentifiers(deps.email),
        deps.auth.newEmailCodePrefix(deps.userId),
      ),
    ])
  } catch (error) {
    deps.log.error('account.email_change_cleanup_failed', {}, error)
  }

  try {
    await deps.sendEmail(
      emailChangedNoticeEmail({
        to: deps.email,
        newEmail,
        locale: deps.locale,
        appUrl: deps.appUrl,
      }),
    )
  } catch (error) {
    if (!(error instanceof EmailError)) {
      throw error
    }
    deps.log.error(
      'account.email_change_notice_failed',
      { failure: error.failure },
      error,
    )
  }
  return { ok: true }
}
