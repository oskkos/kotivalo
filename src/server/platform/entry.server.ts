// What every request passes before the app: its trace, staging's Access check
// and the body limit, in that order (src/server.ts).
import { withAccess } from './access.server'
import { MAX_REQUEST_BYTES, withBodyLimit } from './body.server'
import { handleTraced } from './request.server'

export function handleRequest(
  request: Request,
  app: (request: Request) => Promise<Response>,
): Promise<Response> {
  return handleTraced(request, () =>
    withAccess(request, () => withBodyLimit(request, MAX_REQUEST_BYTES, app)),
  )
}
