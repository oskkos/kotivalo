// The appearance cookie, kept in step with the account's appearance after
// sign-in, on every signed-in page and when the user changes it (spec:
// "Choosing the appearance"). The server reads it to render the chosen scheme.
import { getCookie, setCookie } from '@tanstack/react-start/server'
import {
  COLOR_SCHEME_COOKIE,
  COLOR_SCHEME_COOKIE_MAX_AGE,
  isColorScheme,
  type ColorScheme,
} from '#/lib/color-scheme'

export function setColorSchemeCookie(scheme: ColorScheme): void {
  setCookie(COLOR_SCHEME_COOKIE, scheme, {
    path: '/',
    maxAge: COLOR_SCHEME_COOKIE_MAX_AGE,
    sameSite: 'lax',
  })
}

/** The cookie's appearance; undefined when it is missing or not one. */
export function readColorSchemeCookie(): ColorScheme | undefined {
  const value = getCookie(COLOR_SCHEME_COOKIE)
  return isColorScheme(value) ? value : undefined
}

/**
 * Puts the cookie back to the account's appearance if it is missing or
 * differs. Returns whether it had to.
 */
export function syncColorSchemeCookie(scheme: ColorScheme): boolean {
  if (readColorSchemeCookie() === scheme) {
    return false
  }
  setColorSchemeCookie(scheme)
  return true
}
