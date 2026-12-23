// Test-only: see src/server/platform/test-payments.server.ts.
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/test/payments')({
  server: {
    handlers: {
      // Imported on use: the module needs the Workers runtime, and the route
      // tree is also loaded where there is none (unit tests, the client).
      GET: async ({ request }) => {
        const { testPaymentsResponse } =
          await import('#/server/platform/test-payments.server')
        return testPaymentsResponse(request)
      },
      POST: async ({ request }) => {
        const { testPaymentsResponse } =
          await import('#/server/platform/test-payments.server')
        return testPaymentsResponse(request)
      },
    },
  },
})
