// The user guide's address, by language (openspec: support, "Help and support
// on the account page"). The guide is its own site; Finnish is its root.
import type { Locale } from '#/paraglide/runtime.js'

const GUIDE_ORIGIN = 'https://ohje.kotivalo.app'

const GUIDE_PATH: Record<Locale, string> = {
  fi: '/',
  sv: '/sv/',
  en: '/en/',
}

export function guideUrl(locale: Locale): string {
  return `${GUIDE_ORIGIN}${GUIDE_PATH[locale]}`
}

/** A guide page by its name, the same in every language. */
export function guidePageUrl(locale: Locale, page: string): string {
  return `${guideUrl(locale)}${page}/`
}

/** The guide page on installing Kotivalo, in the user's language. */
export function installGuideUrl(locale: Locale): string {
  return `${guideUrl(locale)}asenna-kotivalo/`
}

/** The guide page on Kotivalo Plus, in the user's language. */
export function plusGuideUrl(locale: Locale): string {
  return `${guideUrl(locale)}kotivalo-plus/`
}
