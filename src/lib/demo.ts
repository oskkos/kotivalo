// The open demo's two people (openspec: public-demo).
import type { Locale } from '#/paraglide/runtime.js'

export const DEMO_ROLES = ['annika', 'oskari'] as const

export type DemoRole = (typeof DEMO_ROLES)[number]

/** The cookie that holds the visitor's role, until the browser is closed. */
export const DEMO_ROLE_COOKIE = 'kotivalo_demo'

export function isDemoRole(value: unknown): value is DemoRole {
  return DEMO_ROLES.some((role) => role === value)
}

/** The role in a `Cookie` header; anything else in the cookie is no one. */
export function demoRoleFromCookies(cookies: string): DemoRole | undefined {
  for (const part of cookies.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === DEMO_ROLE_COOKIE) {
      const value = rest.join('=')
      return isDemoRole(value) ? value : undefined
    }
  }
  return undefined
}

/**
 * The parameter that takes a chosen language along between kotivalo.app and
 * the demo (platform/chosen-language.server.ts).
 */
export const LANGUAGE_PARAMETER = 'language'

/** The open demo in the page's language, linked from the front page. */
export function demoUrl(locale: Locale): string {
  return `https://demo.kotivalo.app/?${LANGUAGE_PARAMETER}=${locale}`
}

/** Where a visitor makes an account of their own. */
export function demoSignUpUrl(locale: Locale): string {
  return `https://kotivalo.app/sign-in?${LANGUAGE_PARAMETER}=${locale}`
}

/** The header of the 403 that refuses a call in the demo: `change` or `ai`. */
export const DEMO_REFUSED_HEADER = 'x-demo-refused'

/**
 * The reason of a call the demo refused; a server function's thrown
 * `Response` is what the call rejects with.
 */
export function demoRefusalReason(
  error: unknown,
): 'demo_read_only' | 'demo_no_ai' | undefined {
  if (!(error instanceof Response)) {
    return undefined
  }
  const refused = error.headers.get(DEMO_REFUSED_HEADER)
  if (refused === 'change') {
    return 'demo_read_only'
  }
  return refused === 'ai' ? 'demo_no_ai' : undefined
}

/** The two people's first names, the same in every language. */
export const DEMO_NAMES: Record<DemoRole, string> = {
  annika: 'Annika',
  oskari: 'Oskari',
}
