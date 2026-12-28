// One session read per page load. A page's server functions all run in the
// request that renders it and each checks the session itself, so without
// this the flats list read the session eight times, 16 of the 50 D1 queries
// the Workers Free plan allows an invocation.
import type { Auth, AuthSession } from '#/server/auth/auth'

/** By the request itself, so an entry ends with its request and no other request finds it. */
const reads = new WeakMap<Request, Promise<AuthSession | null>>()

/**
 * The request's `Auth` whose `getSession()` reads once for the whole request
 * and gives every caller, also at the same time, that answer. The read sets
 * the log context's user and the refreshed cookie for the request, so once is
 * enough for them too. Only for GET: everything that signs in or out or
 * changes the user is a POST, and there each call reads again. A failed read
 * is not remembered.
 */
export function withSharedSession(auth: Auth, request: Request): Auth {
  if (request.method !== 'GET') {
    return auth
  }
  return {
    ...auth,
    getSession() {
      const started = reads.get(request)
      if (started) {
        return started
      }
      const read = auth.getSession().catch((error: unknown) => {
        reads.delete(request)
        throw error
      })
      reads.set(request, read)
      return read
    },
  }
}
