import { describe, expect, test } from 'vitest'
import { SEED_ROW_BUDGET } from './database.ts'
import { resetDatabase, type ResetDeps } from './reset.ts'

const DUMP = `CREATE TABLE "a" ("t" text);\nINSERT INTO "a" ("t") VALUES('x');`

function run(overrides: Partial<ResetDeps> = {}, tables = ['a', 'b']) {
  const calls: string[] = []
  const lines: string[] = []
  const reset = () => {
    resetDatabase({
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

describe('The demo starts over every night', () => {
  const demo = {
    d1_databases: [{ database_name: 'kotivalo-demo', database_id: 'd' }],
  }
  const config = {
    env: {
      production: {
        d1_databases: [{ database_name: 'kotivalo', database_id: 'p' }],
      },
      staging: {
        d1_databases: [{ database_name: 'kotivalo-staging', database_id: 's' }],
      },
      demo,
    },
  }
  const built = { name: 'kotivalo-demo', ...demo }
  const given = { environment: 'demo', config, built }

  test("The demo's reset uses the demo's database", () => {
    const { reset, calls } = run(given)
    reset()

    expect(calls).toHaveLength(3)
    for (const call of calls) {
      expect(call).toContain('--remote -c wrangler.jsonc --env demo')
    }
  })

  test('The reset takes only the environment it was asked for', () => {
    for (const change of [
      { built: { ...built, name: 'kotivalo-staging' } },
      { environment: 'production' },
    ]) {
      const { reset, calls } = run({ ...given, ...change })
      expect(reset).toThrow('refusing')
      expect(calls).toEqual([])
    }
  })

  test.each([
    ["staging's build", { built: { ...built, name: 'kotivalo-staging' } }],
    ["production's build", { built: { ...built, name: 'kotivalo' } }],
    [
      "staging's database",
      { config: { env: { ...config.env, demo: config.env.staging } } },
    ],
    [
      "production's database id",
      {
        config: {
          env: {
            ...config.env,
            demo: {
              d1_databases: [
                { database_name: 'kotivalo-demo', database_id: 'p' },
              ],
            },
          },
        },
      },
    ],
  ])('refuses %s', (_, change) => {
    const { reset, calls } = run({ ...given, ...change })
    expect(reset).toThrow('refusing')
    expect(calls).toEqual([])
  })
})
