// What `pnpm check:changed` runs for a set of changed files.

export interface Check {
  name: string
  /** The arguments of `pnpm exec`. */
  args: string[]
}

const LINTED = /\.(js|ts|tsx|json)$/
const SOURCE = /^(src|scripts|docs\/guide\/lib)\/.*\.tsx?$/
const TEST = /\.test\.tsx?$/
/** What checks the messages and the term bank. */
const MESSAGE_TESTS = ['scripts/terms/', 'src/messages.test.ts']

/** Where `pnpm typecheck` keeps what it knows from the previous run. */
export const TYPECHECK_ARGS = [
  'tsc',
  '--noEmit',
  '--incremental',
  '--tsBuildInfoFile',
  'node_modules/.cache/typecheck.tsbuildinfo',
]

/** File names from git's NUL-separated lists, each once. */
export function fileList(...outputs: string[]): string[] {
  const names = outputs.flatMap((output) => output.split('\0'))
  return [...new Set(names.filter((name) => name !== ''))].sort()
}

/**
 * The tests to run for the changed files: the changed ones, those beside a
 * changed file (`a.tsx`: `a.test.ts` or `a.test.tsx`) and, for messages and
 * terms, their checks. Not every test that imports a changed file: CI runs
 * them all, and a shared helper has a minute of them.
 */
export function testsFor(
  files: string[],
  exists: (file: string) => boolean,
): string[] {
  const tests = files.flatMap((file) => {
    if (/^(messages|i18n)\//.test(file)) {
      return MESSAGE_TESTS
    }
    if (!SOURCE.test(file)) {
      return []
    }
    if (TEST.test(file)) {
      return [file]
    }
    const stem = file.replace(/\.tsx?$/, '')
    return [`${stem}.test.ts`, `${stem}.test.tsx`].filter(exists)
  })
  return [...new Set(tests)].sort()
}

/**
 * The checks for the files that changed and still exist. The types are always
 * checked whole, because a change, also a deleted file, can break a file that
 * did not change. ESLint's own cache is not used: it misses exactly that.
 */
export function checksFor(
  files: string[],
  exists: (file: string) => boolean,
): Check[] {
  const checks: Check[] = [{ name: 'typecheck', args: TYPECHECK_ARGS }]
  const linted = files.filter((file) => LINTED.test(file))
  if (linted.length > 0) {
    checks.push({
      name: 'lint',
      args: ['eslint', '--no-warn-ignored', ...linted],
    })
  }
  const tests = testsFor(files, exists)
  if (tests.length > 0) {
    checks.push({ name: 'test', args: ['vitest', 'run', ...tests] })
  }
  return checks
}
