// The Worker's server entry: TanStack Start's handler wrapped in Paraglide's
// middleware, which resolves the request's language (project.inlang/
// paraglide.config.ts) so getLocale() and messages use it during SSR, and in
// handleRequest() (platform/entry.server.ts): the trace, which logs it. Bodies
// over MAX_REQUEST_BYTES are refused before the app reads them, and on staging
// every request without a valid Access token before anything else.
import handler from '@tanstack/react-start/server-entry'
import { paraglideMiddleware } from './paraglide/server.js'
import { handleRequest } from './server/platform/entry.server'
import { runScheduled } from './server/platform/scheduled.server'
import { runDailyReminders } from './features/reminders/daily.server'

export default {
  fetch(request: Request): Promise<Response> {
    return handleRequest(request, (limited) =>
      paraglideMiddleware(limited, () => handler.fetch(limited)),
    )
  },
  // The crons in wrangler.jsonc: at 03:00 UTC the cleanup of expired sign-in
  // data and the email reminders, at 10:00 UTC the push reminders.
  scheduled(
    controller: ScheduledController,
    _env: unknown,
    ctx: ExecutionContext,
  ) {
    ctx.waitUntil(
      runScheduled(controller.scheduledTime, controller.cron, {
        reminders: ({ db, sendEmail, log, today, appUrl }) =>
          runDailyReminders({ db, sendEmail, log, today, options: { appUrl } }),
        pushReminders: ({
          db,
          sendEmail,
          createSendPush,
          log,
          today,
          appUrl,
        }) =>
          runDailyReminders({
            db,
            sendEmail,
            createSendPush,
            log,
            today,
            options: { appUrl, channel: 'push' },
          }),
      }),
    )
  },
}
