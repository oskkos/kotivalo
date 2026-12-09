// The scheduled handler: at 03:00 UTC the daily cleanup (openspec: privacy)
// and then the email reminders, at 10:00 UTC the push reminders (openspec:
// reminders), each cron its own invocation with its own limits. Thin: the cleanup's plan is
// src/server/db/cleanup.ts and the reminders are a job the entry passes in,
// because the platform may not import features. Built like the request
// context, but with no request, so the logger has no trace or user.
import { env } from 'cloudflare:workers'
import { isoDateInFinland, type IsoDate } from '#/lib/dates'
import { countsOf, cleanupStatements } from '#/server/db/cleanup'
import type { SendEmail } from '#/server/email/email'
import type { Logger } from '#/server/log/log'
import type { SendPush } from '#/server/push/message'
import { atomically, createDb, type Db } from './db.server'
import { createLogger, isLogLevel } from './logger.server'
import { createSendEmail } from './mailer.server'
import { createSendPush } from './push.server'
import { workerVersion } from './version.server'

/**
 * Deletes what has expired as of `now`, in one batch, and logs how many rows
 * of each kind. A failure is logged, not thrown: the job runs again
 * tomorrow, and nothing waits for it.
 */
export async function cleanUpExpired(
  db: Db,
  log: Logger,
  now: Date,
): Promise<void> {
  try {
    const results = await atomically(db, cleanupStatements(db, now))
    log.info('privacy.expired_data_deleted', { ...countsOf(results) })
  } catch (error) {
    log.error('privacy.cleanup_failed', {}, error)
  }
}

/** What a scheduled job runs with. */
export interface ScheduledJobContext {
  db: Db
  sendEmail: SendEmail
  log: Logger
  /** The date in Finland. */
  today: IsoDate
  /** The app's origin, for links in emails: there is no request to take it from. */
  appUrl: string
  /**
   * The push sender, built on use: a missing key throws there, so the job
   * can log its own failure.
   */
  createSendPush: () => SendPush
}

/** The jobs the crons run, passed in by the entry. */
export interface ScheduledJobs {
  /** After the cleanup, at 03:00 UTC. */
  reminders: (context: ScheduledJobContext) => Promise<unknown>
  /** At 10:00 UTC, noon in Finland in winter. */
  pushReminders: (context: ScheduledJobContext) => Promise<unknown>
}

/** The crons of wrangler.jsonc. */
export const DAILY_CRON = '0 3 * * *'
export const PUSH_CRON = '0 10 * * *'

function scheduledLogger(): Logger {
  return createLogger({
    base: workerVersion(),
    minLevel: isLogLevel(env.LOG_LEVEL) ? env.LOG_LEVEL : 'info',
  })
}

/** The cleanup alone, as the `scheduled` handler used to run it. */
export function runCleanup(now: Date = new Date()): Promise<void> {
  return cleanUpExpired(createDb(env.DB), scheduledLogger(), now)
}

/**
 * The `scheduled` handler's work, by the cron that fired. At 03:00 UTC the
 * cleanup, then the email reminders; at 10:00 UTC the push reminders. Each
 * job catches its own failure so one can't stop another. The date is the one
 * in Finland at the scheduled time (the same as UTC's at both hours).
 */
export async function runScheduled(
  scheduledTime: number,
  cron: string,
  jobs: ScheduledJobs,
): Promise<void> {
  const log = scheduledLogger()
  const db = createDb(env.DB)
  const when = new Date(scheduledTime)
  const context: ScheduledJobContext = {
    db,
    sendEmail: createSendEmail(env, log),
    log,
    today: isoDateInFinland(when),
    appUrl: env.APP_URL,
    createSendPush: () => createSendPush(env, log),
  }
  switch (cron) {
    case DAILY_CRON:
      await cleanUpExpired(db, log, when)
      await runJob(log, 'reminders', () => jobs.reminders(context))
      return
    case PUSH_CRON:
      await runJob(log, 'push_reminders', () => jobs.pushReminders(context))
      return
    default:
      log.error('scheduled.unknown_cron', { cron })
  }
}

/** Runs a job and logs its failure: a job never throws into the handler. */
async function runJob(
  log: Logger,
  name: string,
  job: () => Promise<unknown>,
): Promise<void> {
  try {
    await job()
  } catch (error) {
    log.error('scheduled.job_failed', { job: name }, error)
  }
}
