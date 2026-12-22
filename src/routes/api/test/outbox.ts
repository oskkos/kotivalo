// Staging only: see src/server/platform/test-inbox.server.ts.
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/test/outbox')({
  server: {
    handlers: {
      GET: async () => {
        const { testOutboxResponse } =
          await import('#/server/platform/test-inbox.server')
        return testOutboxResponse()
      },
    },
  },
})
