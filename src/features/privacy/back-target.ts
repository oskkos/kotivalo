// Where the back link of /privacy and /terms goes: the page the reader came
// from (`?from=`), a path in this app. `/welcome` is allowed here, although
// `safeRedirect` refuses it as a place to go after a step, because a reader
// who opened the pages from the welcome page should return to it.
import { safeRedirect } from '#/lib/redirect'

const WELCOME = '/welcome'

export function backTarget(from: string | undefined): string {
  if (from === undefined) {
    return '/sign-in'
  }
  if (from.startsWith(WELCOME)) {
    const rest = from.slice(WELCOME.length)
    if (
      (rest === '' || rest.startsWith('?')) &&
      safeRedirect(`/x${rest}`) !== '/'
    ) {
      return from
    }
  }
  return safeRedirect(from)
}
