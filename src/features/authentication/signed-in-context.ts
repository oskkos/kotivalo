import { redirect } from '@tanstack/react-router'

/** Pages a user can open without having accepted the current terms. */
const TERMS_FREE_PATHS = [
  '/accept-terms',
  '/account',
  '/account/delete',
  '/account/email',
  '/plus/withdraw',
]

export interface SignedInUser {
  name: string
  localeReset: boolean
  termsAccepted: boolean
}

/**
 * The checks every signed-in page makes of a signed-in user (spec: "Pages for
 * signed-in users only", "Asking for a display name", "Accepting a new version
 * of the terms"): throws the redirect that sends the user where they must go
 * first, otherwise returns the route context.
 */
export function signedInContext<User extends SignedInUser>(
  user: User,
  location: { pathname: string; href: string },
): { user: User } {
  // The language cookie was put back to the account's language: load the
  // page again so it renders in that language from the start (on the
  // server a redirect carrying the cookie, in the browser a full reload).
  if (user.localeReset) {
    throw redirect({ href: location.href, reloadDocument: true })
  }
  // A user without a name gives one before anything else, then comes back.
  if (user.name === '' && location.pathname !== '/welcome') {
    throw redirect({ to: '/welcome', search: { redirect: location.href } })
  }
  // A user who hasn't accepted the current terms does so before anything
  // else. The account pages stay open, so someone who doesn't accept can
  // still download their data and delete their account, and so does
  // withdrawing from a purchase, a right the law gives. The welcome page
  // accepts them with the name.
  if (
    user.name !== '' &&
    !user.termsAccepted &&
    !TERMS_FREE_PATHS.includes(location.pathname)
  ) {
    throw redirect({
      to: '/accept-terms',
      search: { redirect: location.href },
    })
  }
  return { user }
}
