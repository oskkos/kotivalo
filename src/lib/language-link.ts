// A link that opens in a given language (spec: "Choosing the language before
// sign-in"): the server keeps the parameter as the chosen language and opens
// the address without it (platform/chosen-language.server.ts).
import type { Locale } from '#/paraglide/runtime.js'

export const LANGUAGE_PARAMETER = 'language'

export function inLanguage(address: string, locale: Locale): string {
  const url = new URL(address)
  url.searchParams.set(LANGUAGE_PARAMETER, locale)
  return url.href
}
