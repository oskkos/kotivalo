// What `pnpm check:changed` runs for a set of changed files.

export interface Check {
  name: string
  /** The arguments of `pnpm exec`. */
  args: string[]
}

/** The files ESLint checks and a test can import. */
const CODE = /\.(js|ts|tsx|json)$/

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
 * The checks for the files that changed and still exist. The types are always
 * checked whole, because a change, also a deleted file, can break a file that
 * did not change. ESLint's own cache is not used: it misses exactly that.
 */
export function checksFor(files: string[]): Check[] {
  const checks: Check[] = [{ name: 'typecheck', args: TYPECHECK_ARGS }]
  const code = files.filter((file) => CODE.test(file))
  if (code.length > 0) {
    checks.push(
      { name: 'lint', args: ['eslint', '--no-warn-ignored', ...code] },
      {
        name: 'test',
        args: ['vitest', 'related', '--run', '--passWithNoTests', ...code],
      },
    )
  }
  return checks
}
