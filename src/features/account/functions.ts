// Server functions for the account page (openspec: account).
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { setLocaleCookie } from '#/features/authentication/locale-cookie.server'
import { localeInput } from '#/features/authentication/schemas'
import { userRepository } from '#/features/authentication/user.repository.server'
import { billingRepository } from '#/features/plus-subscription/billing.repository.server'
import { pushSubscriptionRepository } from '#/features/reminders/push-subscription.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { getRequestContext } from '#/server/platform/context.server'
import { consumeLimit } from '#/server/platform/limits.server'
import { setColorScheme, setLanguage } from './account.server'
import { setColorSchemeCookie } from './color-scheme-cookie.server'
import {
  accountDeletion,
  deleteAccount,
  requestDeletionCode,
  type AccountDeletionDeps,
} from './deletion.server'
import {
  changeEmailInput,
  colorSchemeInput,
  currentCodeInput,
  deleteAccountInput,
  newEmailCodeInput,
} from './schemas'
import {
  changeAccountEmail,
  checkCurrentCode,
  requestCurrentCode,
  requestNewCode,
  type EmailChangeDeps,
} from './email-change.server'

/** Stores the language on the account and in the language cookie. */
export const setAccountLanguage = createServerFn({ method: 'POST' })
  .validator(localeInput)
  .handler(async ({ data }) => {
    const context = getRequestContext()
    const session = await context.auth.getSession()
    if (!session) {
      throw new Error('Not signed in')
    }
    const result = await setLanguage(
      {
        userId: session.user.id,
        currentLocale: session.user.locale,
        users: userRepository(context.db),
        log: context.log,
        now: () => new Date(),
      },
      data.locale,
    )
    setLocaleCookie(data.locale)
    return result
  })

/** Stores the appearance on the account and in the appearance cookie. */
export const setAccountColorScheme = createServerFn({ method: 'POST' })
  .validator(colorSchemeInput)
  .handler(async ({ data }) => {
    const context = getRequestContext()
    const session = await context.auth.getSession()
    if (!session) {
      throw new Error('Not signed in')
    }
    const result = await setColorScheme(
      {
        userId: session.user.id,
        currentLocale: session.user.locale,
        currentColorScheme: session.user.colorScheme,
        users: userRepository(context.db),
        log: context.log,
        now: () => new Date(),
      },
      data.colorScheme,
    )
    setColorSchemeCookie(data.colorScheme)
    return result
  })

/** The deletion's dependencies for the signed-in user; throws when signed out. */
async function deletionDeps(): Promise<AccountDeletionDeps> {
  const context = getRequestContext()
  const session = await context.auth.getSession()
  if (!session) {
    throw new Error('Not signed in')
  }
  return {
    userId: session.user.id,
    email: session.user.email,
    locale: session.user.locale,
    auth: context.auth,
    sendEmail: context.sendEmail,
    log: context.log,
    consumeLimit: (key, rule) => consumeLimit(context.db, key, rule),
    appUrl: new URL(getRequest().url).origin,
    db: context.db,
    properties: propertyRepository(context.db),
    users: userRepository(context.db),
    storage: context.storage,
    billing: context.billing,
    subscriptions: billingRepository(context.db),
    now: () => new Date(),
  }
}

/** The flats that would be deleted and the flats that would stay. */
export const getAccountDeletion = createServerFn({ method: 'GET' }).handler(
  async () => accountDeletion(await deletionDeps()),
)

/** Emails the code that confirms deleting the account. */
export const requestAccountDeletionCode = createServerFn({
  method: 'POST',
}).handler(async () => requestDeletionCode(await deletionDeps()))

/** Deletes the account when the code from the email is right. */
export const deleteOwnAccount = createServerFn({ method: 'POST' })
  .validator(deleteAccountInput)
  .handler(async ({ data }) => deleteAccount(await deletionDeps(), data.code))

/** The email change's dependencies for the signed-in user; throws when signed out. */
async function emailChangeDeps(): Promise<EmailChangeDeps> {
  const context = getRequestContext()
  const session = await context.auth.getSession()
  if (!session) {
    throw new Error('Not signed in')
  }
  return {
    userId: session.user.id,
    email: session.user.email,
    locale: session.user.locale,
    sessionId: session.id,
    auth: context.auth,
    sendEmail: context.sendEmail,
    log: context.log,
    consumeLimit: (key, rule) => consumeLimit(context.db, key, rule),
    appUrl: new URL(getRequest().url).origin,
    db: context.db,
    users: userRepository(context.db),
    pushSubscriptions: pushSubscriptionRepository(context.db),
    billing: context.billing,
    subscriptions: billingRepository(context.db),
    afterResponse: (promise) => {
      context.afterResponse(promise)
    },
  }
}

/** The number of invitations to the account's current address. */
export const getPendingInvitationCount = createServerFn({
  method: 'GET',
}).handler(async () => {
  const context = getRequestContext()
  const session = await context.auth.getSession()
  if (!session) {
    throw new Error('Not signed in')
  }
  const pending = await sharingRepository(context.db).listForInvitee(
    session.user.email,
    new Date(),
  )
  return pending.length
})

/** Emails the current address the code that confirms an email change. */
export const requestEmailChangeCurrentCode = createServerFn({
  method: 'POST',
}).handler(async () => requestCurrentCode(await emailChangeDeps()))

/** Checks the current address's code, so the page can ask for the new address. */
export const checkEmailChangeCurrentCode = createServerFn({ method: 'POST' })
  .validator(currentCodeInput)
  .handler(async ({ data }) =>
    checkCurrentCode(await emailChangeDeps(), data.currentCode),
  )

/** Emails a code to the new address. */
export const requestEmailChangeNewCode = createServerFn({ method: 'POST' })
  .validator(newEmailCodeInput)
  .handler(async ({ data }) =>
    requestNewCode(await emailChangeDeps(), data.currentCode, data.newEmail),
  )

/** Changes the address when both codes are right. */
export const changeOwnEmail = createServerFn({ method: 'POST' })
  .validator(changeEmailInput)
  .handler(async ({ data }) =>
    changeAccountEmail(await emailChangeDeps(), data),
  )
