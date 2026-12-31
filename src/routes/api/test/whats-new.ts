// Test-only: see src/server/platform/test-inbox.server.ts.
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/test/whats-new')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { testWhatsNewResponse } =
          await import('#/server/platform/test-inbox.server')
        return testWhatsNewResponse(request)
      },
    },
  },
})
