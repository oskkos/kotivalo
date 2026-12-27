// POST /api/demo/role: the role page's buttons, plain HTML forms, so they work
// before the page's scripts have loaded and a crawler following links never
// takes a role (openspec: public-demo).
import { DEMO_ROLE_COOKIE, demoRoleFromCookies, isDemoRole } from '#/lib/demo'
import { getLocale } from '#/paraglide/runtime.js'
import type { Logger } from '#/server/log/log'

export async function demoRoleResponse(
  request: Request,
  deps: { log: Logger; demo: boolean },
): Promise<Response> {
  if (!deps.demo) {
    return new Response('Not found', { status: 404 })
  }
  if (request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { Allow: 'POST' } })
  }
  const role = await request
    .formData()
    .then((form) => form.get('role'))
    .catch(() => null)
  if (!isDemoRole(role)) {
    return new Response('Unknown role', { status: 400 })
  }
  const before = demoRoleFromCookies(request.headers.get('cookie') ?? '')
  deps.log.info('demo.entered', {
    role,
    locale: getLocale(),
    choice: before ? 'change' : 'first',
  })
  return new Response(null, {
    status: 303,
    headers: {
      Location: '/',
      // No Max-Age: the role lasts until the browser is closed.
      'Set-Cookie': `${DEMO_ROLE_COOKIE}=${role}; Path=/; HttpOnly; Secure; SameSite=Lax`,
    },
  })
}
