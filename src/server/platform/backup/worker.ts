// The backup Worker (wrangler.backup.jsonc): a Worker of its own, so the API
// token that exports the database is never in the app's Worker. Two Cron
// Triggers: the database once a day, files every hour with a budget of
// storage operations, because the Free plan allows 50 subrequests a run.
// README, "Backups and restore".
import { createLogger, isLogLevel } from '../logger.server'
import { R2_DELETE_LIMIT } from '../storage.server'
import type { ListedObject } from './plan'
import { backUpDatabase, backUpFiles, type BackupStores } from './run'

export interface BackupEnv {
  /** The app's bucket, read only. */
  FILES: R2Bucket
  /** The backup bucket. */
  BACKUPS: R2Bucket
  ACCOUNT_ID: string
  DATABASE_ID: string
  /** A Cloudflare API token with D1 edit permission (a Worker secret). */
  D1_EXPORT_TOKEN: string
  /** Storage operations a files run may use. */
  FILE_OPS_PER_RUN: string
  LOG_LEVEL: string
}

export const DATABASE_CRON = '0 1 * * *'

async function listAll(bucket: R2Bucket, prefix?: string) {
  const objects: ListedObject[] = []
  let cursor: string | undefined
  do {
    const page = await bucket.list({ prefix, cursor })
    for (const object of page.objects) {
      objects.push({ key: object.key, uploaded: object.uploaded })
    }
    cursor = page.truncated ? page.cursor : undefined
  } while (cursor)
  return objects
}

export function r2Stores(env: BackupEnv): BackupStores {
  return {
    async listSource() {
      return (await listAll(env.FILES)).map((o) => o.key)
    },
    listBackup: (prefix) => listAll(env.BACKUPS, prefix),
    async copyToBackup(sourceKey, backupKey) {
      const object = await env.FILES.get(sourceKey)
      if (!object) {
        return false
      }
      // R2 needs a stream of known length.
      const body = object.body.pipeThrough(new FixedLengthStream(object.size))
      await env.BACKUPS.put(backupKey, body, {
        httpMetadata: object.httpMetadata,
      })
      return true
    },
    async putDump(key, dump) {
      const length = Number(dump.headers.get('content-length'))
      const body =
        dump.body && length > 0
          ? dump.body.pipeThrough(new FixedLengthStream(length))
          : await dump.arrayBuffer()
      await env.BACKUPS.put(key, body, {
        httpMetadata: { contentType: 'application/sql' },
      })
    },
    async putMarker(key) {
      await env.BACKUPS.put(key, new Uint8Array())
    },
    async deleteBackup(keys) {
      for (let start = 0; start < keys.length; start += R2_DELETE_LIMIT) {
        await env.BACKUPS.delete(keys.slice(start, start + R2_DELETE_LIMIT))
      }
    },
  }
}

export default {
  async scheduled(controller, env) {
    const log = createLogger({
      base: { worker: 'backup' },
      context: () => ({}),
      minLevel: isLogLevel(env.LOG_LEVEL) ? env.LOG_LEVEL : 'info',
    })
    const now = new Date(controller.scheduledTime)
    const stores = r2Stores(env)

    if (controller.cron === DATABASE_CRON) {
      try {
        const { key, pruned } = await backUpDatabase(stores, {
          fetch: (input, init) => fetch(input, init),
          accountId: env.ACCOUNT_ID,
          databaseId: env.DATABASE_ID,
          token: env.D1_EXPORT_TOKEN,
          sleep: (ms) => scheduler.wait(ms),
          now,
        })
        log.info('backup.database_exported', { key, pruned })
      } catch (error) {
        log.error('backup.database_failed', {}, error)
      }
      return
    }

    try {
      const plan = await backUpFiles(stores, {
        now,
        budget: Number(env.FILE_OPS_PER_RUN) || 40,
      })
      const changed =
        plan.copy.length +
        plan.mark.length +
        plan.unmark.length +
        plan.purge.length
      if (changed > 0 || plan.pending > 0) {
        log.info('backup.files_backed_up', {
          copied: plan.copy.length - plan.vanished,
          marked: plan.mark.length,
          unmarked: plan.unmark.length,
          purged: plan.purge.length,
          pending: plan.pending,
        })
      }
    } catch (error) {
      log.error('backup.files_failed', {}, error)
    }
  },
} satisfies ExportedHandler<BackupEnv>
