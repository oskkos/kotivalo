// The scheduled handler: runs the daily cleanup (openspec: privacy) and then
// the daily reminders (openspec: reminders). Thin: the cleanup's plan is
// src/server/db/cleanup.ts and the reminders are a job the entry passes in,
// because the platform may not import features. Built like the request
// context, but with no request, so the logger has no trace or user.
import { env } from 'cloudflare:workers'
import { isoDateInFinland, type IsoDate } from '#/lib/dates'
import { countsOf, cleanupStatements } from '#/server/db/cleanup'
import type { SendEmail } from '#/server/email/email'
import type { Logger } from '#/server/log/log'
import { atomically, createDb, type Db } from './db.server'
import { createLogger, isLogLevel } from './logger.server'
import { createSendEmail } from './mailer.server'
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
}

/** The jobs that run after the cleanup, passed in by the entry. */
export interface ScheduledJobs {
  reminders: (context: ScheduledJobContext) => Promise<unknown>
}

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
 * The `scheduled` handler's work: the cleanup, then the jobs, each catching
 * its own failure so one can't stop the other. The date is the one in
 * Finland at the scheduled time (03:00 UTC is the same date there all year).
 */
export async function runScheduled(
  scheduledTime: number,
  jobs: ScheduledJobs,
): Promise<void> {
  const log = scheduledLogger()
  const db = createDb(env.DB)
  const when = new Date(scheduledTime)
  await cleanUpExpired(db, log, when)
  await runJob(log, 'reminders', () =>
    jobs.reminders({
      db,
      sendEmail: createSendEmail(env, log),
      log,
      today: isoDateInFinland(when),
      appUrl: env.APP_URL,
    }),
  )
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
