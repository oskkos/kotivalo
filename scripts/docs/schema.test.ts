import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { cascades, mermaid, parseSchema, schemaPage } from './schema.ts'

const SOURCE = `
import { index, integer, primaryKey, sqliteTable, text, unique } from 'drizzle-orm/sqlite-core'
import { cents, id, instant, isoDate, validity } from './columns'

export const user = sqliteTable('user', {
  id: id(),
  email: text('email').notNull().unique(),
  verified: integer('verified', { mode: 'boolean' }).notNull().default(false),
})

/** Flats. */
export const properties = sqliteTable('properties', {
  id: id(),
  /** E.g. "Kuusikuja 3". */
  streetAddress: text('street_address').notNull(),
})

export const ROLES = ['owner', 'member'] as const

export const propertyAccess = sqliteTable(
  'property_access',
  {
    propertyId: text('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull().references(() => user.id),
    role: text('role', { enum: ROLES }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.propertyId, t.userId] }),
    index('property_access_user_idx').on(t.userId),
  ],
)

export const tenancies = sqliteTable('tenancies', {
  id: id(),
  propertyId: text('property_id')
    .notNull()
    .references(() => properties.id, { onDelete: 'cascade' }),
  ...validity(),
})

export const rentPayments = sqliteTable(
  'rent_payments',
  {
    id: id(),
    tenancyId: text('tenancy_id')
      .notNull()
      .references(() => tenancies.id, { onDelete: 'cascade' }),
    amount: cents('amount').notNull(),
    paidOn: isoDate('paid_on').notNull(),
    createdAt: instant('created_at').notNull(),
  },
  (t) => [unique('rent_payments_once').on(t.tenancyId, t.paidOn)],
)
`

const tables = parseSchema(SOURCE)
const byName = (name: string) => {
  const t = tables.find((x) => x.name === name)
  if (!t) {
    throw new Error(`no table ${name}`)
  }
  return t
}
const columnOf = (table: string, column: string) => {
  const c = byName(table).columns.find((x) => x.name === column)
  if (!c) {
    throw new Error(`no column ${table}.${column}`)
  }
  return c
}

describe('Database schema page', () => {
  test('reads every table in order with its SQL name and source line', () => {
    expect(tables.map((t) => t.name)).toEqual([
      'user',
      'properties',
      'property_access',
      'tenancies',
      'rent_payments',
    ])
    expect(byName('properties')).toMatchObject({
      variable: 'properties',
      doc: 'Flats.',
    })
    expect(byName('user').line).toBe(5)
  })

  test('keeps the column helper and the SQL column name', () => {
    expect(columnOf('rent_payments', 'amount')).toMatchObject({
      property: 'amount',
      helper: 'cents',
      sqlType: 'INTEGER',
      notNull: true,
    })
    expect(columnOf('rent_payments', 'paid_on')).toMatchObject({
      helper: 'isoDate',
      sqlType: 'TEXT',
    })
    expect(columnOf('user', 'id')).toMatchObject({
      helper: 'id',
      primaryKey: true,
      default: 'generated',
    })
    expect(columnOf('user', 'verified')).toMatchObject({
      helper: 'integer (boolean)',
      default: 'false',
    })
    expect(columnOf('user', 'email').unique).toBe(true)
    expect(columnOf('properties', 'street_address').doc).toBe(
      'E.g. "Kuusikuja 3".',
    )
  })

  test('lists the values of an enum column', () => {
    expect(columnOf('property_access', 'role').values).toEqual([
      'owner',
      'member',
    ])
  })

  test('resolves references to SQL names with their delete rule', () => {
    expect(columnOf('property_access', 'property_id').references).toEqual({
      table: 'properties',
      column: 'id',
      onDelete: 'cascade',
    })
    expect(columnOf('property_access', 'user_id').references).toEqual({
      table: 'user',
      column: 'id',
      onDelete: undefined,
    })
  })

  test('marks validity-period tables and expands validity()', () => {
    expect(byName('tenancies').validity).toBe(true)
    expect(byName('rent_payments').validity).toBe(false)
    expect(columnOf('tenancies', 'valid_from')).toMatchObject({
      helper: 'validity',
      notNull: true,
    })
    expect(columnOf('tenancies', 'valid_to').notNull).toBe(false)
  })

  test('reads indexes, unique constraints and composite primary keys', () => {
    expect(byName('property_access').constraints).toEqual([
      { kind: 'primary key', columns: ['property_id', 'user_id'] },
      {
        kind: 'index',
        name: 'property_access_user_idx',
        columns: ['user_id'],
      },
    ])
    expect(columnOf('property_access', 'user_id').primaryKey).toBe(true)
    expect(byName('rent_payments').constraints).toEqual([
      {
        kind: 'unique',
        name: 'rent_payments_once',
        columns: ['tenancy_id', 'paid_on'],
      },
    ])
  })

  test('follows ON DELETE CASCADE chains from a table', () => {
    expect(cascades(tables, 'properties')).toEqual([
      { table: 'property_access', via: 'property_id', children: [] },
      {
        table: 'tenancies',
        via: 'property_id',
        children: [{ table: 'rent_payments', via: 'tenancy_id', children: [] }],
      },
    ])
    // property_access.user_id has no cascade.
    expect(cascades(tables, 'user')).toEqual([])
  })

  test('draws key columns and references in the diagram', () => {
    const diagram = mermaid(tables)
    expect(diagram).toContain('properties ||--o{ tenancies : "property_id"')
    expect(diagram).toContain('    text property_id PK, FK')
    expect(diagram).not.toContain('street_address')
  })

  test('leaves references to tables outside the diagram out', () => {
    const diagram = mermaid(tables.filter((t) => t.name !== 'user'))
    expect(diagram).not.toContain('user ||')
  })

  test('the page lists every table, the cascades and the validity tables', () => {
    const page = schemaPage(tables)
    expect(page).toMatch(/^---\ntitle: "Database schema"/)
    for (const t of tables) {
      expect(page).toContain(`### ${t.name}`)
    }
    expect(page).toContain(
      '  - [`rent_payments`](#rent_payments) (`tenancy_id`)',
    )
    expect(page).toContain('**Validity periods.**')
    expect(page).toContain(
      '- [`property_access`](#property_access).`user_id` → `user`',
    )
  })

  test('reads the real schema', () => {
    const real = parseSchema(
      readFileSync(
        new URL('../../src/server/db/schema.ts', import.meta.url),
        'utf8',
      ),
    )
    expect(real.length).toBeGreaterThan(20)
    for (const t of real) {
      expect(t.columns.length).toBeGreaterThan(0)
      for (const c of t.columns) {
        expect(c.name).toMatch(/^[a-z][a-z0-9_]*$/)
      }
    }
  })
})
