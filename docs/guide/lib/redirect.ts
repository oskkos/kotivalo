// The short addresses of the guide in Swedish and English redirect to the
// guide's own address in that language (spec: "Guide addresses in Swedish and
// English"). Pure: the Worker in redirect/worker.ts only calls it.

const GUIDE_ORIGIN = 'https://ohje.kotivalo.app'

/** The short hosts and the language folder each one leads to. */
const LANGUAGE_BY_HOST: Partial<Record<string, string>> = {
  'guide.kotivalo.app': 'en',
  'hjalp.kotivalo.app': 'sv',
}

/** A temporary redirect: a permanent one would stay in browsers' caches. */
export const REDIRECT_STATUS = 302

/**
 * Where a request to `url` goes: the same path and query under the guide's
 * language folder, without a language folder the path already starts with
 * (a path copied from the guide). `null` for any other host.
 */
export function redirectTarget(url: string): string | null {
  const { hostname, pathname, search } = new URL(url)
  const language = LANGUAGE_BY_HOST[hostname]
  if (language === undefined) {
    return null
  }
  const path = pathname.replace(/^\/(?:sv|en)(?=\/|$)/, '') || '/'
  return `${GUIDE_ORIGIN}/${language}${path}${search}`
}
