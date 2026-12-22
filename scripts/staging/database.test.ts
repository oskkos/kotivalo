import { describe, expect, test } from 'vitest'
import {
  assertStaging,
  assertStagingBuild,
  assertWithinBudget,
  countRows,
  dropStatements,
  SEED_ROW_BUDGET,
  type BuiltConfig,
  type StagingConfig,
} from './database.ts'

const config = (name: string, id: string): StagingConfig => ({
  env: {
    production: {
      d1_databases: [{ database_name: 'kotivalo', database_id: 'prod-id' }],
    },
    staging: { d1_databases: [{ database_name: name, database_id: id }] },
  },
})

describe('the guard of the reset', () => {
  test("accepts staging's own database", () => {
    expect(() => {
      assertStaging('staging', config('kotivalo-staging', 'staging-id'))
    }).not.toThrow()
  })

  test.each([
    ['production', config('kotivalo-staging', 'staging-id')],
    ['', config('kotivalo-staging', 'staging-id')],
    ['staging', config('kotivalo', 'staging-id')],
    ['staging', config('kotivalo-staging', 'prod-id')],
    ['staging', config('kotivalo-staging', '')],
    ['staging', { env: {} }],
  ])('refuses anything else (%s, %j)', (environment, wrangler) => {
    expect(() => {
      assertStaging(environment, wrangler)
    }).toThrow('refusing')
  })

  describe('of the build', () => {
    const staging = {
      d1_databases: [{ database_name: 'kotivalo-staging', database_id: 's' }],
      r2_buckets: [{ bucket_name: 'kotivalo-staging-files' }],
      routes: [{ pattern: 'staging.kotivalo.app' }],
    }
    const check = (built: BuiltConfig) => () => {
      assertStagingBuild(built, { env: { staging } })
    }
    const name = 'kotivalo-staging'

    test("accepts staging's own", () => {
      expect(check({ ...staging, name })).not.toThrow()
    })

    test('refuses a build for another environment', () => {
      expect(check({ ...staging, name: 'kotivalo' })).toThrow(
        'CLOUDFLARE_ENV=staging',
      )
    })

    test.each([
      { d1_databases: [{ database_name: name, database_id: 'p' }] },
      { r2_buckets: [{ bucket_name: 'kotivalo-files' }] },
      { routes: [{ pattern: 'kotivalo.app' }] },
      { build: { command: 'node x.js' } },
    ])('refuses one that was changed: %j', (change) => {
      expect(check({ ...staging, name, ...change })).toThrow('refusing')
    })
  })
})

describe("the seed's rows", () => {
  test('are its INSERT statements, not text that looks like one', () => {
    const dump = `PRAGMA defer_foreign_keys=TRUE;
CREATE TABLE "a" ("t" text);
INSERT INTO "a" ("t") VALUES('one
INSERT INTO two;
three');
INSERT INTO "a" ("t") VALUES('four');
CREATE INDEX "i" ON "a" ("t");`
    expect(countRows(dump)).toBe(2)
  })

  test('may be as many as the budget and no more', () => {
    expect(() => {
      assertWithinBudget(SEED_ROW_BUDGET)
    }).not.toThrow()
    expect(() => {
      assertWithinBudget(SEED_ROW_BUDGET + 1)
    }).toThrow(
      `${String(SEED_ROW_BUDGET + 1)} rows, over its budget of ${String(SEED_ROW_BUDGET)}`,
    )
  })
})

describe('dropStatements', () => {
  const table = (name: string, ...references: string[]) => ({
    name,
    sql: `CREATE TABLE "${name}" ("id" text${references.map((r) => `, FOREIGN KEY ("x") REFERENCES "${r}"("id")`).join('')})`,
  })

  test("leaves SQLite's and Cloudflare's tables", () => {
    expect(
      dropStatements([
        { name: '_cf_KV', sql: null },
        table('d1_migrations'),
        table('sqlite_sequence'),
      ]),
    ).toEqual([
      'PRAGMA defer_foreign_keys = on;',
      'DROP TABLE "d1_migrations";',
    ])
  })

  test('drops a table before the ones it refers to', () => {
    expect(
      dropStatements([
        table('charges', 'flats'),
        table('flats', 'flats'),
        table('treatments', 'flats', 'charges'),
        {
          name: 'notes',
          sql: 'CREATE TABLE notes (f text REFERENCES `flats`)',
        },
      ]).slice(1),
    ).toEqual([
      'DROP TABLE "treatments";',
      'DROP TABLE "notes";',
      'DROP TABLE "charges";',
      'DROP TABLE "flats";',
    ])
  })

  test('drops tables that refer to each other in a circle too', () => {
    expect(dropStatements([table('a', 'b'), table('b', 'a')])).toHaveLength(3)
  })
})
