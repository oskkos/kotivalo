// Server functions for the account page (openspec: account).
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { setLocaleCookie } from '#/features/authentication/locale-cookie.server'
import { localeInput } from '#/features/authentication/schemas'
import { userRepository } from '#/features/authentication/user.repository.server'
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
import { colorSchemeInput, deleteAccountInput } from './schemas'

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
