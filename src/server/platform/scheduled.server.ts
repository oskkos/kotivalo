// The scheduled handler: runs the daily cleanup (openspec: privacy). Thin:
// the plan is src/server/db/cleanup.ts. Built like the request context, but
// with no request, so the logger has no trace or user.
import { env } from 'cloudflare:workers'
import { countsOf, cleanupStatements } from '#/server/db/cleanup'
import type { Logger } from '#/server/log/log'
import { atomically, createDb, type Db } from './db.server'
import { createLogger, isLogLevel } from './logger.server'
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

/** The `scheduled` handler's work. */
export function runCleanup(now: Date = new Date()): Promise<void> {
  const log = createLogger({
    base: workerVersion(),
    minLevel: isLogLevel(env.LOG_LEVEL) ? env.LOG_LEVEL : 'info',
  })
  return cleanUpExpired(createDb(env.DB), log, now)
}
