import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { addTestUser } from '#/test/users.server'
import { orderDump, splitStatements } from '../backup/order-dump.ts'
import { dropStatements, TABLES_SQL, type Table } from './database.ts'

// The SQL of a deploy, run for real against a local D1 with every migration
// applied: a foreign key that breaks the drop shows here, not on staging.

const names = async (sql: string) =>
  (await env.DB.prepare(sql).all<{ name: string }>()).results.map((r) => r.name)
const listTables = async () =>
  (await env.DB.prepare(TABLES_SQL).all<Table>()).results
const ownTables = async () =>
  (await names(TABLES_SQL)).filter((name) => !/^(sqlite_|_cf_)/.test(name))

const runAll = (statements: string[]) =>
  env.DB.batch(statements.map((sql) => env.DB.prepare(sql)))

const value = (v: string | number | null) =>
  v === null
    ? 'NULL'
    : typeof v === 'number'
      ? String(v)
      : `'${v.replaceAll("'", "''")}'`

/** The database as `wrangler d1 export` writes it: schema, rows, indexes. */
async function dumpDatabase(): Promise<string> {
  const { results: schema } = await env.DB.prepare(
    'SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY rowid',
  ).all<{ type: string; name: string; sql: string }>()
  const own = schema.filter(({ name }) => !/^(sqlite_|_cf_)/.test(name))
  const lines = ['PRAGMA defer_foreign_keys=TRUE;']
  for (const { name, sql } of own.filter(({ type }) => type === 'table')) {
    lines.push(`${sql};`)
    const { results } = await env.DB.prepare(`SELECT * FROM "${name}"`).all<
      Record<string, string | number | null>
    >()
    for (const row of results) {
      const columns = Object.keys(row).map((column) => `"${column}"`)
      lines.push(
        `INSERT INTO "${name}" (${columns.join(',')}) VALUES(${Object.values(row).map(value).join(',')});`,
      )
    }
  }
  lines.push(
    ...own.filter(({ type }) => type !== 'table').map(({ sql }) => `${sql};`),
  )
  return lines.join('\n')
}

const NOW = 1797975460077

async function addFlat(id: string, streetAddress: string) {
  await env.DB.prepare(
    'INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at) VALUES (?, ?, ?, ?, 2, 485, ?, ?)',
  )
    .bind(id, streetAddress, '33100', 'Tampere', NOW, NOW)
    .run()
}

const deploy = async (dump: string) => {
  await runAll(dropStatements(await listTables()))
  await runAll(splitStatements(orderDump(dump)))
}

let seed: string
beforeEach(async () => {
  if (seed) {
    await deploy(seed)
    return
  }
  await addTestUser('annika')
  await addFlat('koivukatu', 'Koivukatu 8 A 14')
  await addFlat('satamakatu', 'Satamakatu 2 C 5')
  await runAll([
    `INSERT INTO property_access (property_id, user_id, role, created_at) VALUES ('koivukatu', 'annika', 'owner', ${String(NOW)})`,
    `INSERT INTO tenancies (id, property_id, tenant_name, contract_type, contract_made, valid_from, due_day, created_by, created_at, updated_at) VALUES ('aino', 'koivukatu', 'Aino Koski', 'open_ended', '2025-03-15', '2025-04-01', 5, 'annika', ${String(NOW)}, ${String(NOW)})`,
  ])
  seed = await dumpDatabase()
})

describe('Staging starts from the demo data on every deploy', () => {
  test('Every table is dropped', async () => {
    for (const table of ['properties', 'tenancies', 'user']) {
      const { results } = await env.DB.prepare(`SELECT * FROM ${table}`).all()
      expect(results).not.toEqual([])
    }
    const before = await ownTables()
    expect(before.length).toBeGreaterThan(25)

    await runAll(dropStatements(await listTables()))
    expect(await ownTables()).toEqual([])

    await runAll(splitStatements(orderDump(seed)))
    expect(await ownTables()).toEqual(before)
  })

  test("A deploy replaces staging's data", async () => {
    await addFlat('testikatu', 'Testikatu 1')

    await deploy(seed)

    expect(
      await names(
        'SELECT street_address AS name FROM properties ORDER BY street_address',
      ),
    ).toEqual(['Koivukatu 8 A 14', 'Satamakatu 2 C 5'])
  })

  test('The schema follows the deployed branch', async () => {
    const migrations = () => names('SELECT name FROM d1_migrations')
    const branch = `${seed}
CREATE TABLE "x" ("id" text PRIMARY KEY NOT NULL, "property_id" text REFERENCES "properties"("id"));
INSERT INTO "x" ("id","property_id") VALUES('1','koivukatu');
INSERT INTO "d1_migrations" ("id","name") VALUES(9999,'0042_x.sql');`

    await deploy(branch)
    expect(await migrations()).toContain('0042_x.sql')
    expect(await ownTables()).toContain('x')

    await deploy(seed)
    expect(await migrations()).not.toContain('0042_x.sql')
    expect(await ownTables()).not.toContain('x')
  })
})
