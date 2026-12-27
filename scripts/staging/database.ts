// Starting a database over from seed data (openspec: staging, "Staging starts
// from the demo data on every deploy"; openspec: public-demo): the guard, the
// seed's row budget and the SQL that drops every table. Pure;
// scripts/staging/reset.ts runs it.
import { splitStatements } from '../backup/order-dump.ts'

/**
 * The most rows a seed may have. D1's free plan allows 100,000 rows written a
 * day for the whole account, production included, and an index counts as
 * another row. The seed had 321 rows in December 2026; about twice that.
 */
export const SEED_ROW_BUDGET = 700

/**
 * The environments whose data may be thrown away, each with its Worker (the
 * database has the same name) and bucket. Production has no entry.
 */
export const TARGETS = {
  staging: { worker: 'kotivalo-staging', bucket: 'kotivalo-staging-files' },
  demo: { worker: 'kotivalo-demo', bucket: 'kotivalo-demo-files' },
} as const

export type TargetName = keyof typeof TARGETS

export function targetOf(environment: string): TargetName {
  if (!Object.hasOwn(TARGETS, environment)) {
    throw new Error(
      `refusing to reset "${environment}": only ${Object.keys(TARGETS).join(' or ')}`,
    )
  }
  return environment as TargetName
}

interface EnvironmentConfig {
  d1_databases?: { database_name: string; database_id?: string }[]
  r2_buckets?: { bucket_name: string }[]
  routes?: { pattern: string }[]
}

/** The Wrangler config a build writes, dist/server/wrangler.json. */
export interface BuiltConfig extends EnvironmentConfig {
  name?: string
  /** A command Wrangler would run while deploying, with the token. */
  build?: unknown
}

export interface StagingConfig {
  env: Record<string, EnvironmentConfig | undefined>
}

/** Throws unless `environment` is a target, with a database of its own. */
export function assertTarget(
  environment: string,
  config: StagingConfig,
): TargetName {
  const target = targetOf(environment)
  const { worker } = TARGETS[target]
  const databases = config.env[target]?.d1_databases ?? []
  const others = Object.entries(config.env)
    .filter(([name]) => name !== target)
    .flatMap(([, other]) => other?.d1_databases ?? [])
    .map((database) => database.database_id)
  const [database] = databases
  if (databases.length !== 1 || database.database_name !== worker) {
    const names = databases.map(({ database_name: name }) => name).join(', ')
    throw new Error(
      `refusing to reset "${names}": ${target}'s database is ${worker}`,
    )
  }
  if (!database.database_id || others.includes(database.database_id)) {
    throw new Error(
      "refusing to reset: the database id is another environment's",
    )
  }
  return target
}

/** What a deploy would reach, in a form to compare. */
const targets = (config: EnvironmentConfig | undefined) =>
  JSON.stringify([
    config?.d1_databases?.map((database) => database.database_id),
    config?.r2_buckets?.map((bucket) => bucket.bucket_name),
    config?.routes?.map((route) => route.pattern),
  ])

/**
 * Throws unless the build is the target's, with the database, bucket and
 * address of its environment. A build made without CLOUDFLARE_ENV has the top
 * level's name, `kotivalo`, and deploying it would replace production. The
 * build also comes from a job that ran the app's dependencies.
 */
export function assertTargetBuild(
  target: TargetName,
  built: BuiltConfig,
  config: StagingConfig,
): void {
  if (built.name !== TARGETS[target].worker) {
    throw new Error(
      `refusing to deploy the build of "${String(built.name)}": build with CLOUDFLARE_ENV=${target}`,
    )
  }
  if (targets(built) !== targets(config.env[target])) {
    throw new Error(
      `refusing to deploy: the build's database, bucket or address isn't env.${target}'s`,
    )
  }
  if (built.build !== undefined) {
    throw new Error('refusing to deploy: the build has a command of its own')
  }
}

/** The dump's rows: D1 writes one INSERT for each. */
export function countRows(dump: string): number {
  return splitStatements(dump).filter((s) => /^INSERT INTO /i.test(s)).length
}

export function assertWithinBudget(
  rows: number,
  budget = SEED_ROW_BUDGET,
): void {
  if (rows > budget) {
    throw new Error(
      `the seed has ${String(rows)} rows, over its budget of ${String(budget)} (SEED_ROW_BUDGET, scripts/staging/database.ts)`,
    )
  }
}

export interface Table {
  name: string
  /** Its CREATE TABLE statement; Cloudflare's own tables may hide theirs. */
  sql: string | null
}

export const TABLES_SQL =
  "SELECT name, sql FROM sqlite_master WHERE type = 'table' ORDER BY name"

/** The tables a table's foreign keys refer to, itself left out. */
function referencesOf({ name, sql }: Table): string[] {
  return [...(sql ?? '').matchAll(/\bREFERENCES\s+["'`[]?(\w+)/gi)]
    .map(([, reference]) => reference)
    .filter((reference) => reference !== name)
}

/**
 * One transaction's statements that drop every table but SQLite's and
 * Cloudflare's own. A table goes before the ones it refers to: dropping a
 * table deletes its rows first, and a cascade into a table whose other parent
 * is already gone fails ("no such table").
 */
export function dropStatements(tables: readonly Table[]): string[] {
  let left = tables.filter(
    ({ name }) => !name.startsWith('sqlite_') && !name.startsWith('_cf_'),
  )
  const drops: string[] = []
  while (left.length > 0) {
    const referred = new Set(left.flatMap(referencesOf))
    const free = left.filter(({ name }) => !referred.has(name))
    // Tables that refer to each other in a circle have no right order.
    const next = free.length > 0 ? free : left
    drops.push(...next.map(({ name }) => `DROP TABLE "${name}";`))
    left = left.filter((table) => !next.includes(table))
  }
  return ['PRAGMA defer_foreign_keys = on;', ...drops]
}
