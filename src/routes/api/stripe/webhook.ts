// The payment provider's events; see
// src/features/plus-subscription/webhook.server.ts.
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/stripe/webhook')({
  server: {
    handlers: {
      // Imported on use: the modules need the Workers runtime, and the route
      // tree is also loaded where there is none (unit tests, the client).
      POST: async ({ request }) => {
        const [
          { webhookResponse },
          { billingRepository },
          { userRepository },
          { getRequestContext },
        ] = await Promise.all([
          import('#/features/plus-subscription/webhook.server'),
          import('#/features/plus-subscription/billing.repository.server'),
          import('#/features/authentication/user.repository.server'),
          import('#/server/platform/context.server'),
        ])
        const context = getRequestContext()
        return webhookResponse(request, {
          billing: context.billing,
          subscriptions: billingRepository(context.db),
          users: userRepository(context.db),
          sendEmail: context.sendEmail,
          seller: context.seller,
          log: context.log,
          appUrl: new URL(request.url).origin,
          now: () => new Date(),
        })
      },
    },
  },
})
