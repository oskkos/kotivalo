import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { emptyTables } from '#/test/users.server'
import { FUNNEL_SQL } from './query.ts'
import type { FunnelRow } from './table.ts'

const at = (year: number, month: number, day = 10) =>
  Date.UTC(year, month - 1, day)

async function run(sql: string, ...values: unknown[]) {
  await env.DB.prepare(sql)
    .bind(...values)
    .run()
}

/** An account created at `created`, named unless `name` is empty. */
async function account(
  id: string,
  created: number,
  options: { name?: string; deleted?: boolean } = {},
) {
  await run(
    'INSERT INTO user (id, name, email, email_verified, locale, created_at, updated_at, deleted_at) VALUES (?, ?, ?, 1, ?, ?, ?, ?)',
    id,
    options.name ?? id,
    `${id}@example.com`,
    'fi',
    created,
    created,
    options.deleted ? created + 1 : null,
  )
}

async function flat(id: string) {
  await run(
    'INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    id,
    `Kuusikuja ${id}`,
    '33100',
    'Tampere',
    2,
    485,
    0,
    0,
  )
}

async function access(userId: string, propertyId: string, created: number) {
  await run(
    'INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, ?, ?, ?)',
    propertyId,
    userId,
    'owner',
    created,
  )
}

async function tenancy(id: string, propertyId: string, by: string) {
  await run(
    'INSERT INTO tenancies (id, property_id, tenant_name, contract_type, contract_made, valid_from, due_day, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    id,
    propertyId,
    'Aino Koski',
    'open_ended',
    '2025-02-12',
    '2025-03-01',
    5,
    by,
    0,
    0,
  )
}

async function payment(tenancyId: string, by: string) {
  await run(
    'INSERT INTO rent_payments (id, tenancy_id, month, amount, paid_on, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    crypto.randomUUID(),
    tenancyId,
    '2026-11',
    89000,
    '2026-11-03',
    by,
    0,
  )
}

async function expense(propertyId: string, by: string) {
  await run(
    'INSERT INTO transactions (id, property_id, type, category, amount, date, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    crypto.randomUUID(),
    propertyId,
    'expense',
    'repairs',
    5000,
    '2026-11-04',
    by,
    0,
    0,
  )
}

async function plus(userId: string) {
  await run(
    'INSERT INTO plus_subscriptions (user_id, source, granted_at) VALUES (?, ?, ?)',
    userId,
    'manual',
    0,
  )
}

async function funnel(): Promise<FunnelRow[]> {
  const { results } = await env.DB.prepare(FUNNEL_SQL).all<FunnelRow>()
  return results
}

const row = (rows: FunnelRow[], month: string, kind: FunnelRow['kind']) =>
  rows.find((r) => r.month === month && r.kind === kind)

beforeEach(async () => {
  await emptyTables(
    'rent_payments',
    'transactions',
    'tenancies',
    'plus_subscriptions',
    'property_access',
    'properties',
    'user',
  )
})

describe('Counting how far new accounts get', () => {
  test('The steps of a month', async () => {
    await account('annika', at(2026, 12))
    await account('pekka', at(2026, 12))
    await account('liisa', at(2026, 12), { name: '' })
    await flat('f1')
    await access('annika', 'f1', at(2026, 12))
    await tenancy('t1', 'f1', 'annika')
    await payment('t1', 'annika')

    expect(row(await funnel(), '2026-12', 'other')).toEqual({
      month: '2026-12',
      kind: 'other',
      accounts: 3,
      named: 2,
      flat: 1,
      tenancy: 1,
      activity: 1,
      plus: 0,
      deleted: 0,
    })
  })

  test('An invited account is counted apart', async () => {
    await account('annika', at(2026, 11))
    await account('jussi', at(2026, 12))
    await flat('f1')
    await access('annika', 'f1', at(2026, 11))
    await access('jussi', 'f1', at(2026, 12))

    const rows = await funnel()
    expect(row(rows, '2026-12', 'invited')).toMatchObject({
      accounts: 1,
      named: 1,
      flat: 1,
    })
    expect(row(rows, '2026-12', 'other')).toBeUndefined()
    expect(row(rows, '2026-11', 'other')).toMatchObject({
      accounts: 1,
      flat: 1,
    })
  })

  test('An invited account that adds its own flat later', async () => {
    await account('annika', at(2026, 11))
    await account('jussi', at(2026, 12))
    await flat('f1')
    await flat('f2')
    await access('annika', 'f1', at(2026, 11))
    await access('jussi', 'f1', at(2026, 12, 11))
    await access('jussi', 'f2', at(2026, 12, 15))
    await tenancy('t2', 'f2', 'jussi')

    expect(row(await funnel(), '2026-12', 'invited')).toMatchObject({
      accounts: 1,
      flat: 1,
      tenancy: 1,
    })
  })

  test('An entry counts as the payment step', async () => {
    await account('annika', at(2026, 12))
    await flat('f1')
    await access('annika', 'f1', at(2026, 12))
    await expense('f1', 'annika')

    expect(row(await funnel(), '2026-12', 'other')).toMatchObject({
      activity: 1,
    })
  })

  test('Plus counts as held now', async () => {
    await account('annika', at(2026, 12))
    await plus('annika')

    expect(row(await funnel(), '2026-12', 'other')).toMatchObject({ plus: 1 })
  })

  test('A deleted account is not counted', async () => {
    await account('annika', at(2026, 12))
    await account('pekka', at(2026, 12))
    await account('liisa', at(2026, 12), { deleted: true })
    await flat('f1')
    await access('liisa', 'f1', at(2026, 12))

    expect(row(await funnel(), '2026-12', 'other')).toMatchObject({
      accounts: 2,
      named: 2,
      flat: 0,
      deleted: 1,
    })
  })

  test('Months without accounts are left out', async () => {
    await account('a', at(2026, 10))
    await account('b', at(2026, 12))

    expect((await funnel()).map((r) => r.month)).toEqual(['2026-12', '2026-10'])
  })

  test('Only the twelve latest months are counted', async () => {
    for (let month = 1; month <= 12; month += 1) {
      await account(`a${String(month)}`, at(2025, month))
    }
    await account('b', at(2026, 1))

    const months = (await funnel()).map((r) => r.month)
    expect(months).toHaveLength(12)
    expect(months[0]).toBe('2026-01')
    expect(months).not.toContain('2025-01')
  })
})

describe('The funnel holds no personal data', () => {
  test('The query returns only counts by month', async () => {
    await account('annika', at(2026, 12), { name: 'Annika Virtanen' })
    await flat('f1')
    await access('annika', 'f1', at(2026, 12))

    const rows = await funnel()
    expect(rows.length).toBeGreaterThan(0)
    for (const result of rows) {
      expect(Object.keys(result).sort()).toEqual([
        'accounts',
        'activity',
        'deleted',
        'flat',
        'kind',
        'month',
        'named',
        'plus',
        'tenancy',
      ])
    }
    expect(JSON.stringify(rows)).not.toContain('Annika')
    expect(JSON.stringify(rows)).not.toContain('example.com')
  })

  test('The query only reads', () => {
    expect(FUNNEL_SQL).toMatch(/^WITH [\s\S]*SELECT /)
    expect(FUNNEL_SQL).not.toContain(';')
    expect(FUNNEL_SQL).not.toMatch(
      /\b(INSERT|UPDATE|DELETE|CREATE|DROP|ALTER|REPLACE|PRAGMA|ATTACH)\b/i,
    )
  })
})
