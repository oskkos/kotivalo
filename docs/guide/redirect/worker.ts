// The redirect Worker of the guide's short addresses (docs/guide/lib/redirect.ts
// decides where a request goes). It reads no bindings and keeps no state.
import { redirectTarget, REDIRECT_STATUS } from '../lib/redirect.ts'

export default {
  fetch(request: Request): Response {
    const target = redirectTarget(request.url)
    if (target === null) {
      return new Response('Not found', { status: 404 })
    }
    return Response.redirect(target, REDIRECT_STATUS)
  },
}
