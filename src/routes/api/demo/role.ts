// The demo's role: see src/server/platform/demo-role.server.ts.
import { createFileRoute } from '@tanstack/react-router'

async function handle({ request }: { request: Request }) {
  const [{ demoRoleResponse }, { getRequestContext }, { isDemo }] =
    await Promise.all([
      import('#/server/platform/demo-role.server'),
      import('#/server/platform/context.server'),
      import('#/server/platform/demo.server'),
    ])
  return demoRoleResponse(request, {
    log: getRequestContext().log,
    demo: isDemo(),
  })
}

export const Route = createFileRoute('/api/demo/role')({
  server: { handlers: { GET: handle, POST: handle } },
})
