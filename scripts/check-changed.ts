// pnpm check:changed [--since <ref>]: lint, types and tests for what changed,
// at the same time. By default the uncommitted changes; with --since also the
// commits after <ref>. Prints one line per check, and the output of those
// that failed. CI runs the whole lint, every test,
// Knip, the traceability check and Playwright.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { checksFor, fileList, type Check } from './checks/changed.ts'

const { values } = parseArgs({
  options: { since: { type: 'string', default: 'HEAD' } },
})

const git = (...args: string[]) =>
  execFileSync('git', args, { encoding: 'utf8' })

const commit = git(
  'rev-parse',
  '--verify',
  '--end-of-options',
  `${values.since}^{commit}`,
).trim()
const untracked = git('ls-files', '--others', '--exclude-standard', '-z')
const changed = fileList(git('diff', '--name-only', '-z', commit), untracked)
if (changed.length === 0) {
  console.error(
    `Nothing changed since ${values.since}. For commits, give --since <ref>.`,
  )
  process.exit(1)
}
const existing = fileList(
  git('diff', '--name-only', '--diff-filter=d', '-z', commit),
  untracked,
)

// Once, before the checks: they all read src/paraglide/, so nothing may
// rewrite it while they run (PARAGLIDE_COMPILED, vitest.config.ts).
execFileSync('pnpm', ['run', 'i18n:compile'], { stdio: 'ignore' })

function run({ name, args }: Check): Promise<boolean> {
  const started = performance.now()
  return new Promise((resolve, reject) => {
    const child = spawn('pnpm', ['exec', ...args], {
      env: { ...process.env, PARAGLIDE_COMPILED: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    const output: Buffer[] = []
    child.stdout.on('data', (chunk: Buffer) => output.push(chunk))
    child.stderr.on('data', (chunk: Buffer) => output.push(chunk))
    child.on('error', reject)
    child.on('close', (code) => {
      const seconds = ((performance.now() - started) / 1000).toFixed(0)
      const ok = code === 0
      console.log(`${ok ? '✓' : '✗'} ${name} (${seconds} s)`)
      if (!ok) {
        console.log(Buffer.concat(output).toString('utf8'))
      }
      resolve(ok)
    })
  })
}

console.log(`${String(changed.length)} changed files`)
const results = await Promise.all(checksFor(existing, existsSync).map(run))
process.exitCode = results.every(Boolean) ? 0 : 1
