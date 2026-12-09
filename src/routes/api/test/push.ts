// Test-only: see src/server/platform/test-push.server.ts.
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/test/push')({
  server: {
    handlers: {
      // Imported on use: the module needs the Workers runtime, and the route
      // tree is also loaded where there is none (unit tests, the client).
      GET: async ({ request }) => {
        const { testPushResponse } =
          await import('#/server/platform/test-push.server')
        return testPushResponse(request)
      },
    },
  },
})
