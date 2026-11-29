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
