// pnpm check:worker-size: the production Worker's compressed size against
// its budget (scripts/ci/worker-size.ts). Needs the production build in
// dist/. Uploads nothing. In CI the sizes go to the job summary.
import { execFileSync } from 'node:child_process'
import { appendFileSync, globSync, readFileSync } from 'node:fs'
import { relative } from 'node:path'
import { gzipSync } from 'node:zlib'
import { BUDGET_KIB, gzipKib, sizeSummary } from './ci/worker-size.ts'

const SERVER = 'dist/server'

const total = gzipKib(
  execFileSync(
    'pnpm',
    [
      'exec',
      'wrangler',
      'deploy',
      '--dry-run',
      '-c',
      `${SERVER}/wrangler.json`,
    ],
    { encoding: 'utf8' },
  ),
)
const modules = globSync(`${SERVER}/**/*.js`).map((path) => ({
  name: relative(SERVER, path),
  gzipBytes: gzipSync(readFileSync(path)).length,
}))

const summary = sizeSummary(total, modules)
console.log(summary)
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary)
}
if (total > BUDGET_KIB) {
  console.error(
    `The Worker is over its budget of ${String(BUDGET_KIB)} KiB. Look for a library the server doesn't need among the largest modules; raise BUDGET_KIB in scripts/ci/worker-size.ts only if the growth is intended.`,
  )
  process.exit(1)
}
