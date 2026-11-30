// The backup Worker's two jobs, over small interfaces so they run in tests
// with in-memory buckets and a fake fetch. worker.ts wires them to R2 and the
// Cloudflare API.
import {
  DUMP_PREFIX,
  FILE_PREFIX,
  MARKER_PREFIX,
  dumpKey,
  expiredDumps,
  planFiles,
  type FilePlan,
  type ListedObject,
} from './plan'

export interface BackupStores {
  /** Every key in the app's bucket. */
  listSource(): Promise<string[]>
  /** Every object in the backup bucket under the prefix, keys in full. */
  listBackup(prefix: string): Promise<ListedObject[]>
  /** Copies an app file to the backup key; false if it vanished meanwhile. */
  copyToBackup(sourceKey: string, backupKey: string): Promise<boolean>
  /** Stores a database dump downloaded from the signed URL. */
  putDump(key: string, dump: Response): Promise<void>
  /** Writes an empty object (a deletion marker). */
  putMarker(key: string): Promise<void>
  /** Deletes backup objects, any number of them. */
  deleteBackup(keys: readonly string[]): Promise<void>
}

// ---- The database --------------------------------------------------------

export class D1ExportError extends Error {
  override name = 'D1ExportError'
}

interface ExportResponse {
  success: boolean
  errors?: { code?: number; message?: string }[]
  result?: {
    at_bookmark?: string
    status?: string
    error?: string
    result?: { filename?: string; signed_url?: string }
  }
}

export interface D1ExportOptions {
  fetch: typeof fetch
  accountId: string
  databaseId: string
  token: string
  sleep: (ms: number) => Promise<void>
  /** Each poll is a subrequest; the Free plan allows 50 per run. */
  maxPolls?: number
  pollIntervalMs?: number
}

/**
 * Asks the D1 export API for a SQL dump and polls it to the end (an export
 * that is not polled is cancelled). Returns the dump's signed URL, valid one
 * hour. The database serves no queries while the export runs.
 */
export async function exportDatabase(options: D1ExportOptions) {
  const { fetch, accountId, databaseId, token, sleep } = options
  const maxPolls = options.maxPolls ?? 30
  const pollIntervalMs = options.pollIntervalMs ?? 2000
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/export`

  let bookmark: string | undefined
  for (let attempt = 0; attempt <= maxPolls; attempt++) {
    if (attempt > 0) {
      await sleep(pollIntervalMs)
    }
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        output_format: 'polling',
        ...(bookmark ? { current_bookmark: bookmark } : {}),
      }),
    })
    const body = await response.json<ExportResponse>()
    if (!response.ok || !body.success) {
      const reason = body.errors?.map((e) => e.message).join('; ')
      throw new D1ExportError(
        `export request failed (${String(response.status)}): ${reason ?? 'no reason'}`,
      )
    }
    const result = body.result
    if (result?.status === 'error') {
      throw new D1ExportError(`export failed: ${result.error ?? 'no reason'}`)
    }
    const signedUrl = result?.result?.signed_url
    if (result?.status === 'complete' && signedUrl) {
      return signedUrl
    }
    bookmark = result?.at_bookmark ?? bookmark
  }
  throw new D1ExportError(`export not complete after ${String(maxPolls)} polls`)
}

/** Exports the database into today's dump and removes expired dumps. */
export async function backUpDatabase(
  stores: BackupStores,
  options: D1ExportOptions & { now: Date },
) {
  const signedUrl = await exportDatabase(options)
  const download = await options.fetch(signedUrl)
  if (!download.ok) {
    throw new D1ExportError(`dump download failed (${String(download.status)})`)
  }
  const key = dumpKey(options.now)
  await stores.putDump(key, download)
  const expired = expiredDumps(
    (await stores.listBackup(DUMP_PREFIX)).filter((d) => d.key !== key),
    options.now,
  )
  await stores.deleteBackup(expired)
  return { key, pruned: expired.length }
}

// ---- Files ---------------------------------------------------------------

function strip(prefix: string, objects: readonly ListedObject[]) {
  return objects.map((o) => ({ ...o, key: o.key.slice(prefix.length) }))
}

/** Copies new files, marks deleted ones and purges expired ones. */
export async function backUpFiles(
  stores: BackupStores,
  options: { now: Date; budget: number },
): Promise<FilePlan & { vanished: number }> {
  const [source, copied, markers] = await Promise.all([
    stores.listSource(),
    stores.listBackup(FILE_PREFIX),
    stores.listBackup(MARKER_PREFIX),
  ])
  const plan = planFiles({
    source,
    copied: strip(FILE_PREFIX, copied).map((o) => o.key),
    markers: strip(MARKER_PREFIX, markers),
    now: options.now,
    budget: options.budget,
  })

  await stores.deleteBackup([
    ...plan.purge.flatMap((k) => [FILE_PREFIX + k, MARKER_PREFIX + k]),
    ...plan.unmark.map((k) => MARKER_PREFIX + k),
  ])
  for (const key of plan.mark) {
    await stores.putMarker(MARKER_PREFIX + key)
  }
  let vanished = 0
  for (const key of plan.copy) {
    if (!(await stores.copyToBackup(key, FILE_PREFIX + key))) {
      vanished++
    }
  }
  return { ...plan, vanished }
}
