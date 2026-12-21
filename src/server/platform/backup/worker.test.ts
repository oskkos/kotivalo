import { afterEach, describe, expect, test, vi } from 'vitest'
import worker, { type BackupEnv } from './worker'

const emptyBucket = {
  list: () => Promise.resolve({ objects: [], truncated: false }),
} as unknown as R2Bucket

const env: BackupEnv = {
  FILES: emptyBucket,
  BACKUPS: emptyBucket,
  ACCOUNT_ID: 'account',
  DATABASE_ID: 'database',
  D1_EXPORT_TOKEN: 'token',
  FILE_OPS_PER_RUN: '40',
  LOG_LEVEL: 'info',
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Alerting when a scheduled job has not run', () => {
  test('A file run with nothing to copy still logs its line', async () => {
    const lines: string[] = []
    vi.spyOn(console, 'log').mockImplementation((line: string) => {
      lines.push(line)
    })

    await worker.scheduled(
      {
        cron: '30 * * * *',
        scheduledTime: Date.parse('2026-12-22T10:30:00Z'),
      } as ScheduledController,
      env,
    )

    const logged = lines
      .map((line) => JSON.parse(line) as Record<string, unknown>)
      .filter((line) => line.event === 'backup.files_backed_up')
    expect(logged).toHaveLength(1)
    expect(logged[0]).toMatchObject({
      copied: 0,
      marked: 0,
      unmarked: 0,
      purged: 0,
      pending: 0,
    })
  })
})
