// The demo data's files, from the local bucket to a target's (design.md of
// staging-environment, decision 5). Two halves, because they run in two jobs:
// the one that fills in the demo data has no secrets. Keys come from the
// database that refers to them, since Wrangler can't list a bucket. The upload
// uses R2's S3 API, so that the workflow's token can be limited to the
// target's bucket (scripts/r2/s3.ts).
import { signS3 } from '../r2/s3.ts'
import { TARGETS, type TargetName } from './database.ts'

export const FILES_SQL =
  'SELECT key, content_type FROM receipts UNION ALL SELECT key, content_type FROM property_documents'

export interface SeedFile {
  key: string
  content_type: string
}

type Wrangler = (args: string[]) => string

const LOCAL = ['--local', '-c', 'wrangler.jsonc']

/** The file's name in the folder: its key without the slash. */
export const fileName = (key: string) => key.replaceAll('/', '_')

/** Copies the files the local database refers to into `folder`. */
export function collectFiles(wrangler: Wrangler, folder: string): SeedFile[] {
  const [listed] = JSON.parse(
    wrangler([
      ...['d1', 'execute', 'DB', ...LOCAL],
      ...['--json', '--command', FILES_SQL],
    ]),
  ) as [{ results: SeedFile[] }]
  const files = listed.results
  for (const { key } of files) {
    wrangler([
      ...['r2', 'object', 'get', `kotivalo-files/${key}`, ...LOCAL],
      ...['--file', `${folder}/${fileName(key)}`],
    ])
  }
  return files
}

export interface UploadDeps {
  fetch: typeof fetch
  read: (path: string) => Uint8Array<ArrayBuffer>
  now: () => Date
  accountId: string
  token: string
}

/** Puts the collected files into the target's bucket under the same keys. */
export async function uploadFiles(
  deps: UploadDeps,
  target: TargetName,
  folder: string,
  files: readonly SeedFile[],
): Promise<void> {
  const { accountId, token } = deps
  const verified = await deps.fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/tokens/verify`,
    { headers: { authorization: `Bearer ${token}` } },
  )
  const { result } = (await verified.json().catch(() => ({}))) as {
    result?: { id?: string } | null
  }
  if (!verified.ok || !result?.id) {
    throw new Error(
      `The token can't be verified (${String(verified.status)}): is it an account API token?`,
    )
  }
  for (const { key, content_type: contentType } of files) {
    const body = deps.read(`${folder}/${fileName(key)}`)
    const { url, headers } = signS3(
      { accountId, keyId: result.id, token },
      { method: 'PUT', bucket: TARGETS[target].bucket, key, body },
      deps.now(),
    )
    const response = await deps.fetch(url, {
      method: 'PUT',
      headers: { ...headers, 'content-type': contentType },
      body,
    })
    if (!response.ok) {
      throw new Error(`${key} was not stored: ${String(response.status)}`)
    }
  }
}
