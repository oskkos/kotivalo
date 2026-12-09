// Test-only: see src/server/platform/test-inbox.server.ts.
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/test/reminders')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { testRemindersResponse } =
          await import('#/server/platform/test-inbox.server')
        const { getRequestContext } =
          await import('#/server/platform/context.server')
        const { runDailyReminders } =
          await import('#/features/reminders/daily.server')
        return testRemindersResponse(
          request,
          ({ today, channel, userId, appUrl }) => {
            const { db, sendEmail, push, log } = getRequestContext()
            return runDailyReminders({
              db,
              sendEmail,
              createSendPush: () => push.createSend(),
              log,
              today,
              options: {
                channel,
                appUrl,
                onlyUserId: userId,
                sleep: () => Promise.resolve(),
              },
            })
          },
        )
      },
    },
  },
})
