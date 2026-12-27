// The server side of the demo's refusal, run before every server function
// (src/start.ts).
import { DEMO_REFUSED_HEADER, demoRoleFromCookies } from '#/lib/demo'
import type { Logger } from '#/server/log/log'
import { refusalOf } from './refusal'

/**
 * Throws the 403 the caller's call rejects with when the demo refuses the
 * function. A thrown `Error` would be a 500 and logged as one.
 */
export function refuseInDemo(
  call: { demo: boolean; method: string; name: string; cookie: string },
  log: Logger,
): void {
  const refused = call.demo ? refusalOf(call.method, call.name) : undefined
  if (!refused) {
    return
  }
  // The function and the role only: nothing the visitor typed.
  log.info('demo.change_refused', {
    function: call.name,
    role: demoRoleFromCookies(call.cookie),
  })
  // A server function's thrown Response goes to its caller as it is.
  // eslint-disable-next-line @typescript-eslint/only-throw-error
  throw new Response(null, {
    status: 403,
    headers: { [DEMO_REFUSED_HEADER]: refused },
  })
}
