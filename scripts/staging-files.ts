// node scripts/staging-files.ts collect|upload <folder>: the demo data's files
// from the local bucket into a folder, and from it to staging's bucket
// (scripts/staging/files.ts). Run by the staging workflow.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { collectFiles, uploadFiles, type SeedFile } from './staging/files.ts'

const [action, folder] = process.argv.slice(2)
if (!folder || (action !== 'collect' && action !== 'upload')) {
  console.error('usage: node scripts/staging-files.ts collect|upload <folder>')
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
  const files = JSON.parse(readFileSync(list, 'utf8')) as SeedFile[]
  uploadFiles(wrangler, folder, files)
  console.log(`Uploaded ${String(files.length)} files`)
}
