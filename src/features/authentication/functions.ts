// Server functions for signing in, called by the sign-in page and the
// signed-in layout. The logic is in sign-in.server.ts; these validate the
// input with the shared schemas and wire in the request context.
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import {
  setColorSchemeCookie,
  syncColorSchemeCookie,
} from '#/features/account/color-scheme-cookie.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { TERMS_VERSION } from '#/features/privacy/version'
import { hasNews } from '#/features/whats-new/whats-new.server'
import { getLocale } from '#/paraglide/runtime.js'
import { getRequestContext } from '#/server/platform/context.server'
import { isDemo } from '#/server/platform/demo.server'
import { consumeLimit } from '#/server/platform/limits.server'
import { setDisplayName as setName } from './display-name.server'
import { setLocaleCookie } from './locale-cookie.server'
import { pushSubscriptionRepository } from '#/features/reminders/push-subscription.repository.server'
import {
  displayNameInput,
  requestCodeInput,
  signOutInput,
  verifyCodeInput,
} from './schemas'
import {
  requestCode,
  signOutUser,
  verifyCode,
  type SignInDeps,
} from './sign-in.server'
import { userRepository } from './user.repository.server'

function signInDeps(): SignInDeps {
  const context = getRequestContext()
  return {
    auth: context.auth,
    sendEmail: context.sendEmail,
    log: context.log,
    consumeLimit: (key, rule) => consumeLimit(context.db, key, rule),
    clientIp: context.clientIp(),
    requestLocale: getLocale(),
    appUrl: new URL(getRequest().url).origin,
    users: userRepository(context.db),
    pushSubscriptions: pushSubscriptionRepository(context.db),
    now: () => new Date(),
  }
}

export const requestSignInCode = createServerFn({ method: 'POST' })
  .validator(requestCodeInput)
  .handler(({ data }) => requestCode(signInDeps(), data.email, data.locale))

export const verifySignInCode = createServerFn({ method: 'POST' })
  .validator(verifyCodeInput)
  .handler(async ({ data }) => {
    const result = await verifyCode(
      signInDeps(),
      data.email,
      data.code,
      data.locale,
      data.push,
    )
    if (result.ok) {
      setLocaleCookie(result.locale)
      // The appearance follows the user to this device.
      setColorSchemeCookie(result.colorScheme)
    }
    return result
  })

/**
 * The signed-in user, or null. Also puts the language cookie back in step
 * with the account's language if it was changed or removed; `localeReset`
 * then tells the layout to reload, because this request already resolved
 * its language from the old cookie. The appearance cookie is put back the
 * same way without a reload: the signed-in layout applies the account's
 * `colorScheme` in the browser, after the page has painted once in the
 * cookie's old scheme.
 */
export const getSignedInUser = createServerFn({ method: 'GET' }).handler(
  async () => {
    const session = await getRequestContext().auth.getSession()
    if (!session) {
      return null
    }
    const { id, email, name, locale, colorScheme, termsVersion, whatsNewSeen } =
      session.user
    const localeReset = getLocale() !== locale
    if (localeReset) {
      setLocaleCookie(locale)
    }
    syncColorSchemeCookie(colorScheme)
    return {
      email,
      name,
      locale,
      localeReset,
      colorScheme,
      termsAccepted: termsVersion === TERMS_VERSION,
      whatsNewSeen,
      // The demo can't save that the page was opened, so it has no dot.
      hasNews:
        !isDemo() &&
        (await hasNews(whatsNewSeen, () =>
          planRepository(getRequestContext().db).usesPlus(id),
        )),
    }
  },
)

export const setDisplayName = createServerFn({ method: 'POST' })
  .validator(displayNameInput)
  .handler(async ({ data }) => {
    const context = getRequestContext()
    const session = await context.auth.getSession()
    if (!session) {
      throw new Error('Not signed in')
    }
    return setName(
      {
        userId: session.user.id,
        users: userRepository(context.db),
        log: context.log,
        now: () => new Date(),
      },
      data.name,
    )
  })

/** Signs out, turning off this browser's push reminders if it gives its endpoint. */
export const signOut = createServerFn({ method: 'POST' })
  .validator(signOutInput)
  .handler(async ({ data }) => {
    const { auth, log, db } = getRequestContext()
    await signOutUser(
      { auth, log, pushSubscriptions: pushSubscriptionRepository(db) },
      data?.pushEndpoint,
    )
  })
