// Builds the data export's ZIP in the browser (openspec: data-export): the
// spreadsheets and the text file, and every receipt and document fetched
// from the same access-checked routes as when they are opened in the app.
// The Worker never zips: a ZIP needs a CRC-32 over every byte, which doesn't
// fit the Free plan's CPU time. fflate is loaded here, on the click, so it
// stays out of the account page's bundle.
import { documentUrl } from '#/features/documents/kinds'
import { receiptUrl } from '#/features/transactions/labels'
import type { ExportData } from './export-data'
import { exportFiles, exportPaths, readMe, readMeName } from './export-files'
import type { CsvLocale } from './csv'

/** Files fetched at a time. */
export const FETCH_CONCURRENCY = 4

/** What a fetch gives back; `fetch` of the browser fits. */
export interface FileResponse {
  status: number
  arrayBuffer(): Promise<ArrayBuffer>
}

/** Fetches a file; `signal` is aborted once another fetch has failed. */
export type FetchFile = (
  url: string,
  signal: AbortSignal,
) => Promise<FileResponse>

interface Wanted {
  path: string
  url: string
}

/** The files to fetch, in the order of the paths. */
function wantedFiles(data: ExportData, locale: CsvLocale): Wanted[] {
  const paths = exportPaths(data, locale)
  return [
    ...data.entries.flatMap((entry) =>
      entry.receipt
        ? [
            {
              path: paths.receipts[entry.receipt.id],
              url: receiptUrl(entry.receipt.id),
            },
          ]
        : [],
    ),
    ...data.documents.map((document) => ({
      path: paths.documents[document.id],
      url: documentUrl(document.id),
    })),
  ]
}

/** The number of files that will be fetched, for the progress. */
export function fileCount(data: ExportData): number {
  return data.documents.length + data.entries.filter((e) => e.receipt).length
}

/** Answers that mean the file is gone or no longer the user's to see. */
const MISSING_STATUSES = new Set([403, 404])

/** A file request the server answered with an error of its own. */
export class FileStatusError extends Error {
  constructor(readonly status: number) {
    super(`A file request answered ${String(status)}`)
    this.name = 'FileStatusError'
  }
}

/** The ZIP and how many files had to be left out of it. */
export interface BuiltExport {
  blob: Blob
  missing: number
}

/**
 * The export as a ZIP. A file that answers 404 or 403 (deleted meanwhile,
 * or access removed) is left out and named in the text file. Any other
 * answer, or a request that fails (the connection is lost), rejects, so
 * nothing is saved: half an export would look complete. The first failure
 * aborts the other fetches and stops the rest from starting.
 */
export async function buildExport(
  data: ExportData,
  locale: CsvLocale,
  fetchFile: FetchFile,
  onProgress: (done: number, total: number) => void,
  now: Date = new Date(),
): Promise<BuiltExport> {
  const wanted = wantedFiles(data, locale)
  const fetched = new Map<string, Uint8Array>()
  const missing: string[] = []
  let done = 0
  onProgress(done, wanted.length)

  const queue = [...wanted]
  const stop = new AbortController()
  // A function, so the check after each await isn't narrowed away.
  const stopped = () => stop.signal.aborted
  async function worker(): Promise<void> {
    try {
      while (!stopped()) {
        const file = queue.shift()
        if (!file) {
          return
        }
        const response = await fetchFile(file.url, stop.signal)
        if (response.status !== 200 && !MISSING_STATUSES.has(response.status)) {
          throw new FileStatusError(response.status)
        }
        const content =
          response.status === 200
            ? new Uint8Array(await response.arrayBuffer())
            : undefined
        if (stopped()) {
          return
        }
        if (content) {
          fetched.set(file.path, content)
        } else {
          missing.push(file.path)
        }
        done += 1
        onProgress(done, wanted.length)
      }
    } catch (error) {
      stop.abort()
      throw error
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(FETCH_CONCURRENCY, wanted.length) }, worker),
  )

  const { strToU8, zipSync } = await import('fflate')
  const entries: Record<string, [Uint8Array, { level: 0 | 6 }]> = {}
  for (const sheet of exportFiles(data, locale)) {
    entries[sheet.name] = [strToU8(sheet.text), { level: 6 }]
  }
  entries[readMeName(locale)] = [
    strToU8(readMe(data, missing.sort(), locale, now)),
    { level: 6 },
  ]
  // Receipts and documents are compressed already: stored as they are.
  for (const file of wanted) {
    const bytes = fetched.get(file.path)
    if (bytes) {
      entries[file.path] = [bytes, { level: 0 }]
    }
  }
  const zipped = zipSync(entries)
  return {
    blob: new Blob([zipped], { type: 'application/zip' }),
    missing: missing.length,
  }
}
