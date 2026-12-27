// What every request passes before the app: its trace, staging's Access check,
// the demo's request limit and the body limit, in that order (src/server.ts).
import { env } from 'cloudflare:workers'
import { withAccess } from './access.server'
import { MAX_REQUEST_BYTES, withBodyLimit } from './body.server'
import { withDemoLimit } from './demo-limit.server'
import { handleTraced } from './request.server'

export function handleRequest(
  request: Request,
  app: (request: Request) => Promise<Response>,
): Promise<Response> {
  return handleTraced(request, () =>
    withAccess(request, () =>
      withDemoLimit(request, env, () =>
        withBodyLimit(request, MAX_REQUEST_BYTES, app),
      ),
    ),
  )
}
