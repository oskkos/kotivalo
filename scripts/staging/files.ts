// The demo data's files, from the local bucket to staging's (design.md of
// staging-environment, decision 5). Two halves, because they run in two jobs:
// the one that fills in the demo data has no secrets. Keys come from the
// database that refers to them, since Wrangler can't list a bucket.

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

/** Puts the collected files into staging's bucket under the same keys. */
export function uploadFiles(
  wrangler: Wrangler,
  folder: string,
  files: readonly SeedFile[],
): void {
  for (const { key, content_type: contentType } of files) {
    wrangler([
      ...['r2', 'object', 'put', `kotivalo-staging-files/${key}`],
      ...['--remote', '--jurisdiction', 'eu', '-c', 'wrangler.jsonc'],
      ...['--file', `${folder}/${fileName(key)}`],
      ...['--content-type', contentType],
    ])
  }
}
