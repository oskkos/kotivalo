// What every request passes before the app: its trace, staging's Access check,
// the demo's request limit, a language in the address and the body limit, in
// that order (src/server.ts).
import { env } from 'cloudflare:workers'
import { withAccess } from './access.server'
import { MAX_REQUEST_BYTES, withBodyLimit } from './body.server'
import { withChosenLanguage } from './chosen-language.server'
import { withDemoLimit } from './demo-limit.server'
import { handleTraced } from './request.server'

export function handleRequest(
  request: Request,
  app: (request: Request) => Promise<Response>,
): Promise<Response> {
  return handleTraced(request, () =>
    withAccess(request, () =>
      withDemoLimit(request, env, () =>
        withChosenLanguage(request, (visit) =>
          withBodyLimit(visit, MAX_REQUEST_BYTES, app),
        ),
      ),
    ),
  )
}
