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

/** Anything that isn't one of the three appearances reads as `system`. */
export function toColorScheme(value: unknown): ColorScheme {
  return isColorScheme(value) ? value : DEFAULT_COLOR_SCHEME
}
