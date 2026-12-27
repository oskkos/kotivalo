// node scripts/staging-files.ts collect <folder> | upload <folder> staging|demo:
// the demo data's files from the local bucket into a folder, and from it to
// that environment's bucket (scripts/staging/files.ts). Run by the staging and
// demo workflows.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { targetOf } from './staging/database.ts'
import { collectFiles, uploadFiles, type SeedFile } from './staging/files.ts'

const [action, folder, environment] = process.argv.slice(2)
if (!folder || (action !== 'collect' && action !== 'upload')) {
  console.error(
    'usage: node scripts/staging-files.ts collect <folder> | upload <folder> staging|demo',
  )
  process.exit(1)
}
const list = join(folder, 'files.json')
const wrangler = (args: string[]) =>
  execFileSync('pnpm', ['exec', 'wrangler', ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  })

if (action === 'collect') {
  mkdirSync(folder, { recursive: true })
  const files = collectFiles(wrangler, folder)
  writeFileSync(list, JSON.stringify(files, null, 2))
  console.log(`Collected ${String(files.length)} files`)
} else {
  const target = targetOf(environment)
  const files = JSON.parse(readFileSync(list, 'utf8')) as SeedFile[]
  const { CLOUDFLARE_ACCOUNT_ID: accountId, CLOUDFLARE_API_TOKEN: token } =
    process.env
  if (!accountId || !token) {
    console.error('CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN are needed')
    process.exit(1)
  }
  await uploadFiles(
    {
      fetch,
      read: (path) => new Uint8Array(readFileSync(path)),
      now: () => new Date(),
      accountId,
      token,
    },
    target,
    folder,
    files,
  )
  console.log(`Uploaded ${String(files.length)} files`)
}
