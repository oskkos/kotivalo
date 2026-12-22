import { describe, expect, test } from 'vitest'
import { SEED_ROW_BUDGET } from './database.ts'
import { resetStaging, type ResetDeps } from './reset.ts'

const DUMP = `CREATE TABLE "a" ("t" text);\nINSERT INTO "a" ("t") VALUES('x');`

function run(overrides: Partial<ResetDeps> = {}, tables = ['a', 'b']) {
  const calls: string[] = []
  const lines: string[] = []
  const reset = () => {
    resetStaging({
      environment: 'staging',
      config: {
        env: {
          production: {
            d1_databases: [{ database_name: 'kotivalo', database_id: 'p' }],
          },
          staging: {
            d1_databases: [
              { database_name: 'kotivalo-staging', database_id: 's' },
            ],
          },
        },
      },
      built: {
        name: 'kotivalo-staging',
        d1_databases: [{ database_name: 'kotivalo-staging', database_id: 's' }],
      },
      dump: DUMP,
      wrangler: (args) => {
        calls.push(args.join(' '))
        return JSON.stringify([
          { results: tables.map((name) => ({ name, sql: null })) },
        ])
      },
      sqlFile: (sql) => sql,
      log: (line) => lines.push(line),
      ...overrides,
    })
  }
  return { reset, calls, lines }
}

describe('Staging starts from the demo data on every deploy', () => {
  test('lists the tables, drops them and imports the dump, all on staging', () => {
    const { reset, calls, lines } = run()
    reset()

    expect(calls).toHaveLength(3)
    for (const call of calls) {
      expect(call).toContain('--remote -c wrangler.jsonc --env staging')
    }
    expect(calls[1]).toContain('DROP TABLE "a";\nDROP TABLE "b";')
    expect(calls[2]).toContain(DUMP)
    expect(lines).toEqual(['Dropped 2 tables', 'Imported 1 rows'])
  })

  test('an empty database gets the dump alone', () => {
    const { reset, calls } = run({}, [])
    reset()
    expect(calls).toHaveLength(2)
  })

  test('A seed over its budget is refused', () => {
    const rows = SEED_ROW_BUDGET + 1
    const { reset, calls } = run({
      dump: `INSERT INTO "a" ("t") VALUES('x');\n`.repeat(rows),
    })
    expect(reset).toThrow(
      `${String(rows)} rows, over its budget of ${String(SEED_ROW_BUDGET)}`,
    )
    expect(calls).toEqual([])
  })

  test("The drop refuses production's database", () => {
    const production = run({ environment: 'production' })
    expect(production.reset).toThrow('refusing')
    expect(production.calls).toEqual([])

    const pointedAtProduction = run({
      config: {
        env: {
          staging: {
            d1_databases: [{ database_name: 'kotivalo', database_id: 'p' }],
          },
        },
      },
    })
    expect(pointedAtProduction.reset).toThrow('"kotivalo"')
    expect(pointedAtProduction.calls).toEqual([])
  })

  test("a build that isn't staging's stops it before the drop", () => {
    const { reset, calls } = run({ built: { name: 'kotivalo' } })
    expect(reset).toThrow('refusing')
    expect(calls).toEqual([])
  })
})
