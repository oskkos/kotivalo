// A link of a building contact to a website, a residents' portal or a fault
// report form (openspec: building-info). It becomes the `href` of a link the
// flat's other users open, and React doesn't stop a `javascript:` address, so
// the server stores only what passes `parseLink()`, and the card checks again.

const MAX_LINK_LENGTH = 500

/** A written scheme: `https:`, `javascript:`; `example.fi:8080` reads as one. */
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i

/**
 * The web address to store, or undefined when the text isn't one: `http` or
 * `https`, a host with a point in it, no user name or password, at most 500
 * characters. `https://` is added to a text written without a scheme.
 */
export function parseLink(text: string): string | undefined {
  const written = text.trim()
  if (written === '' || written.length > MAX_LINK_LENGTH) {
    return undefined
  }
  let url: URL
  try {
    url = new URL(HAS_SCHEME.test(written) ? written : `https://${written}`)
  } catch {
    return undefined
  }
  if (
    (url.protocol !== 'http:' && url.protocol !== 'https:') ||
    !url.hostname.includes('.') ||
    url.username !== '' ||
    url.password !== '' ||
    url.href.length > MAX_LINK_LENGTH
  ) {
    return undefined
  }
  return url.href
}

/** The host a stored link leads to, shown beside its name. */
export function linkHost(link: string): string {
  return new URL(link).host
}
