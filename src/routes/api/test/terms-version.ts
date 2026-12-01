// Test-only: see src/server/platform/test-inbox.server.ts.
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/test/terms-version')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { testTermsVersionResponse } =
          await import('#/server/platform/test-inbox.server')
        return testTermsVersionResponse(request)
      },
    },
  },
})
