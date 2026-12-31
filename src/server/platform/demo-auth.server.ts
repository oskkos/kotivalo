// The demo's `Auth` (openspec: public-demo): the role cookie says which of the
// two people the visitor is. The cookie isn't signed, because anyone may be
// either of them, so the demo needs no secret and writes no session. Nobody
// signs in or out any other way.
import { eq } from 'drizzle-orm'
import { colorSchemeFromCookies } from '#/lib/color-scheme'
import { demoRoleFromCookies } from '#/lib/demo'
import { getLocale } from '#/paraglide/runtime.js'
import type { Auth } from '#/server/auth/auth'
import { user } from '#/server/db/schema'
import type { Db } from './db.server'
import { demoEmail } from './demo.server'
import { addLogContext } from './log-context.server'

/** How long the answer says a session lasts; the cookie itself ends it. */
const SESSION_MILLISECONDS = 24 * 60 * 60 * 1000

export function createDemoAuth(options: {
  db: Db
  /** The demo's tag (`demoTag()`). */
  tag: string
  headers: () => Headers
}): Auth {
  const refuse = () =>
    Promise.reject(new Error('The demo has no signing in or out'))
  const refuseNow = (): never => {
    throw new Error('The demo has no signing in or out')
  }
  return {
    async getSession() {
      const cookies = options.headers().get('cookie') ?? ''
      const role = demoRoleFromCookies(cookies)
      if (!role) {
        return null
      }
      const row = await options.db
        .select({
          id: user.id,
          email: user.email,
          name: user.name,
          // Accepted when the data was filled in, with the deployed code.
          termsVersion: user.termsVersion,
          whatsNewSeen: user.whatsNewSeen,
        })
        .from(user)
        .where(eq(user.email, demoEmail(role, options.tag)))
        .get()
      if (!row) {
        return null
      }
      addLogContext({ userId: row.id })
      return {
        id: `demo-${role}`,
        user: {
          ...row,
          // The visitor's own choices, not the account's: nothing is saved.
          locale: getLocale(),
          colorScheme: colorSchemeFromCookies(cookies),
        },
        expiresAt: new Date(Date.now() + SESSION_MILLISECONDS),
      }
    },
    createSignInCode: refuse,
    createDeletionCode: refuse,
    checkDeletionCode: refuse,
    createEmailChangeCode: refuse,
    checkEmailChangeCode: refuse,
    createNewEmailCode: refuse,
    changeEmail: refuse,
    codeIdentifiers: refuseNow,
    newEmailCodePrefix: refuseNow,
    signInWithCode: refuse,
    signOut: refuse,
    findLocale: refuse,
  }
}
