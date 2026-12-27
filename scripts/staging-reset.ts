// node scripts/staging-reset.ts staging|demo <ordered-dump.sql>: starts that
// database over from the seed (scripts/staging/reset.ts). Run by the staging
// and demo workflows with that environment's build in dist/.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ts from 'typescript'
import type { BuiltConfig, StagingConfig } from './staging/database.ts'
import { resetDatabase } from './staging/reset.ts'

const [environment, dump] = process.argv.slice(2)
if (!environment || !dump) {
  console.error('usage: node scripts/staging-reset.ts staging|demo <dump.sql>')
  process.exit(1)
}
const { config } = ts.parseConfigFileTextToJson(
  'wrangler.jsonc',
  readFileSync('wrangler.jsonc', 'utf8'),
) as { config: StagingConfig }
const folder = mkdtempSync(join(tmpdir(), 'staging-reset-'))
let files = 0

resetDatabase({
  environment,
  config,
  built: JSON.parse(
    readFileSync('dist/server/wrangler.json', 'utf8'),
  ) as BuiltConfig,
  dump: readFileSync(dump, 'utf8'),
  wrangler: (args) =>
    execFileSync('pnpm', ['exec', 'wrangler', ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
    }),
  sqlFile: (sql) => {
    files += 1
    const path = join(folder, `${String(files)}.sql`)
    writeFileSync(path, sql)
    return path
  },
  log: (line) => {
    console.log(line)
  },
})
