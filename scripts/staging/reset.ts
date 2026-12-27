// Drops a target's tables and imports the seed (design.md of
// staging-environment, decision 4). Everything is checked before the first
// statement runs. Wrangler and the files are passed in, for the tests.
import {
  assertTarget,
  assertTargetBuild,
  assertWithinBudget,
  countRows,
  dropStatements,
  TABLES_SQL,
  type BuiltConfig,
  type StagingConfig,
  type Table,
} from './database.ts'

export interface ResetDeps {
  /** The `--env` asked for. */
  environment: string
  /** wrangler.jsonc. */
  config: StagingConfig
  /** The Wrangler config of the build that will be deployed. */
  built: BuiltConfig
  /** The ordered dump. */
  dump: string
  /** Runs `wrangler <args>` and returns its output. */
  wrangler: (args: string[]) => string
  /** Writes the SQL to a temporary file and returns its path. */
  sqlFile: (sql: string) => string
  log: (line: string) => void
}

export function resetDatabase(deps: ResetDeps): void {
  const target = assertTarget(deps.environment, deps.config)
  assertTargetBuild(target, deps.built, deps.config)
  const rows = countRows(deps.dump)
  assertWithinBudget(rows)

  // `-c`: a build redirects Wrangler to its own config, which has no --env.
  const execute = (...args: string[]) =>
    deps.wrangler([
      ...['d1', 'execute', 'DB', '--remote', '-c', 'wrangler.jsonc'],
      ...['--env', target, '--yes', ...args],
    ])
  const [listed] = JSON.parse(execute('--json', '--command', TABLES_SQL)) as [
    { results: Table[] },
  ]
  const drop = dropStatements(listed.results)
  // The first statement is the PRAGMA: an empty database has nothing to drop.
  if (drop.length > 1) {
    execute('--file', deps.sqlFile(drop.join('\n')))
  }
  deps.log(`Dropped ${String(drop.length - 1)} tables`)
  execute('--file', deps.sqlFile(deps.dump))
  deps.log(`Imported ${String(rows)} rows`)
}
