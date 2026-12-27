// The appearance a user chose (spec: "Choosing the appearance"): follow the
// device, or always light or dark. Stored on the account as text.
export const COLOR_SCHEMES = ['system', 'light', 'dark'] as const

export type ColorScheme = (typeof COLOR_SCHEMES)[number]

/** The cookie that tells the server which scheme to render. */
export const COLOR_SCHEME_COOKIE = 'kotivalo_color_scheme'

/** A year, in seconds. */
export const COLOR_SCHEME_COOKIE_MAX_AGE = 365 * 24 * 60 * 60

export const DEFAULT_COLOR_SCHEME: ColorScheme = 'system'

export function isColorScheme(value: unknown): value is ColorScheme {
  return COLOR_SCHEMES.some((scheme) => scheme === value)
}

/** The appearance in a `Cookie` header or `document.cookie` string. */
export function colorSchemeFromCookies(cookies: string): ColorScheme {
  for (const part of cookies.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === COLOR_SCHEME_COOKIE) {
      return toColorScheme(rest.join('='))
    }
  }
  return DEFAULT_COLOR_SCHEME
}

/** Keeps the appearance in this browser's cookie; browser only. */
export function writeColorSchemeCookie(scheme: ColorScheme): void {
  document.cookie = `${COLOR_SCHEME_COOKIE}=${scheme}; Path=/; Max-Age=${String(COLOR_SCHEME_COOKIE_MAX_AGE)}; SameSite=Lax`
}

/** Anything that isn't one of the three appearances reads as `system`. */
export function toColorScheme(value: unknown): ColorScheme {
  return isColorScheme(value) ? value : DEFAULT_COLOR_SCHEME
}
