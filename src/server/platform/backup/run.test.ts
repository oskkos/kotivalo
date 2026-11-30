import { describe, expect, test, vi } from 'vitest'
import type { ListedObject } from './plan'
import {
  backUpDatabase,
  backUpFiles,
  exportDatabase,
  type BackupStores,
  type D1ExportOptions,
} from './run'

const now = new Date('2026-11-30T01:00:00Z')
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000)

/** Two in-memory buckets behind BackupStores. */
function memoryStores(
  source: string[],
  backup: Record<string, Date> = {},
): BackupStores & { source: Set<string>; backup: Map<string, Date> } {
  const sourceKeys = new Set(source)
  const backupKeys = new Map(Object.entries(backup))
  return {
    source: sourceKeys,
    backup: backupKeys,
    listSource: () => Promise.resolve([...sourceKeys]),
    listBackup: (prefix) =>
      Promise.resolve(
        [...backupKeys]
          .filter(([key]) => key.startsWith(prefix))
          .map(([key, uploaded]): ListedObject => ({ key, uploaded })),
      ),
    copyToBackup(sourceKey, backupKey) {
      if (!sourceKeys.has(sourceKey)) {
        return Promise.resolve(false)
      }
      backupKeys.set(backupKey, now)
      return Promise.resolve(true)
    },
    putDump(key) {
      backupKeys.set(key, now)
      return Promise.resolve()
    },
    putMarker(key) {
      backupKeys.set(key, now)
      return Promise.resolve()
    },
    deleteBackup(keys) {
      keys.forEach((key) => backupKeys.delete(key))
      return Promise.resolve()
    },
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status })

function exportOptions(responses: Response[]) {
  const fetch = vi.fn<typeof globalThis.fetch>(() => {
    const next = responses.shift()
    return Promise.resolve(next ?? new Response('dump', { status: 200 }))
  })
  return {
    fetch,
    accountId: 'acc',
    databaseId: 'db',
    token: 'token',
    sleep: () => Promise.resolve(),
    maxPolls: 3,
  } satisfies D1ExportOptions
}

/** The JSON body a fetch call sent. */
const sentBody = (init: RequestInit | undefined): unknown =>
  JSON.parse(init?.body as string)

const inProgress = () =>
  json({ success: true, result: { at_bookmark: 'bm-1' } })
const complete = () =>
  json({
    success: true,
    result: {
      at_bookmark: 'bm-1',
      status: 'complete',
      result: { signed_url: 'https://example.com/dump.sql' },
    },
  })

describe('exportDatabase', () => {
  test('polls with the bookmark until the export is complete', async () => {
    const options = exportOptions([inProgress(), complete()])
    await expect(exportDatabase(options)).resolves.toBe(
      'https://example.com/dump.sql',
    )
    expect(options.fetch).toHaveBeenCalledTimes(2)
    const [url, first] = options.fetch.mock.calls[0] ?? []
    expect(url).toBe(
      'https://api.cloudflare.com/client/v4/accounts/acc/d1/database/db/export',
    )
    expect(first?.headers).toMatchObject({ authorization: 'Bearer token' })
    expect(sentBody(first)).toEqual({ output_format: 'polling' })
    expect(sentBody(options.fetch.mock.calls[1]?.[1])).toEqual({
      output_format: 'polling',
      current_bookmark: 'bm-1',
    })
  })

  test('fails on an API error', async () => {
    const options = exportOptions([
      json({ success: false, errors: [{ message: 'no access' }] }, 403),
    ])
    await expect(exportDatabase(options)).rejects.toThrow(/403.*no access/)
  })

  test('fails when the export reports an error', async () => {
    const options = exportOptions([
      json({ success: true, result: { status: 'error', error: 'too big' } }),
    ])
    await expect(exportDatabase(options)).rejects.toThrow(/too big/)
  })

  test('gives up after the last poll', async () => {
    const options = exportOptions([
      inProgress(),
      inProgress(),
      inProgress(),
      inProgress(),
    ])
    await expect(exportDatabase(options)).rejects.toThrow(/after 3 polls/)
    expect(options.fetch).toHaveBeenCalledTimes(4)
  })
})

describe('backUpDatabase', () => {
  test('stores the dump of the day and removes expired dumps', async () => {
    const stores = memoryStores([], {
      'd1/2026-10-01.sql': daysAgo(60),
      'd1/2026-11-29.sql': daysAgo(1),
      'files/receipts/a': daysAgo(60),
    })
    const result = await backUpDatabase(stores, {
      ...exportOptions([complete()]),
      now,
    })
    expect(result).toEqual({ key: 'd1/2026-11-30.sql', pruned: 1 })
    expect([...stores.backup.keys()].sort()).toEqual([
      'd1/2026-11-29.sql',
      'd1/2026-11-30.sql',
      'files/receipts/a',
    ])
  })

  test('fails when the dump cannot be downloaded', async () => {
    const stores = memoryStores([])
    const options = exportOptions([
      complete(),
      new Response('', { status: 403 }),
    ])
    await expect(backUpDatabase(stores, { ...options, now })).rejects.toThrow(
      /download failed \(403\)/,
    )
    expect(stores.backup.size).toBe(0)
  })
})

describe('backUpFiles', () => {
  test('copies, marks and purges until the buckets agree', async () => {
    const stores = memoryStores(['receipts/new', 'receipts/kept'], {
      'files/receipts/kept': daysAgo(90),
      'files/receipts/gone': daysAgo(90),
      'files/receipts/expired': daysAgo(90),
      'deleted/receipts/expired': daysAgo(30),
    })
    const result = await backUpFiles(stores, { now, budget: 40 })
    expect(result).toMatchObject({
      copy: ['receipts/new'],
      mark: ['receipts/gone'],
      purge: ['receipts/expired'],
      pending: 0,
      vanished: 0,
    })
    expect([...stores.backup.keys()].sort()).toEqual([
      'deleted/receipts/gone',
      'files/receipts/gone',
      'files/receipts/kept',
      'files/receipts/new',
    ])
  })

  test('counts a file deleted during the run as vanished', async () => {
    const stores = memoryStores(['receipts/a'])
    stores.copyToBackup = () => Promise.resolve(false)
    const result = await backUpFiles(stores, { now, budget: 40 })
    expect(result.vanished).toBe(1)
    expect(stores.backup.size).toBe(0)
  })
})
