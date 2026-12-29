// What needs attention, loaded from the database (openspec: attention):
// whose flats count, and a fixed number of queries.
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { depositReturnRepository } from '#/features/deposits/deposit-return.repository.server'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { recurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import { rentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import {
  tenancyRepository,
  type TenancyFields,
} from '#/features/tenancies/tenancy.repository.server'
import { createDb, type Db } from '#/server/platform/db.server'
import { grantPlus, removePlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { getAttention, type AttentionDeps } from './attention.server'
import { tenantNamed } from '#/test/tenants'

const db = createDb(env.DB)
// 22 November 2026 at noon in Finland.
const now = new Date(Date.UTC(2026, 10, 22, 10, 0, 0))

const deps = (userId: string, database: Db = db): AttentionDeps => ({
  userId,
  properties: propertyRepository(database),
  plan: planRepository(database),
  tenancies: tenancyRepository(database),
  payments: rentPaymentRepository(database),
  amounts: recurringAmountRepository(database),
  depositReturns: depositReturnRepository(database),
  ownership: ownershipRepository(database),
  locale: 'fi-FI',
  now: () => now,
})

/** The database with every statement prepared or batched counted. */
function countingDb() {
  const counter = { queries: 0 }
  const d1 = Object.assign(Object.create(env.DB) as D1Database, {
    prepare: (query: string) => {
      counter.queries += 1
      return env.DB.prepare(query)
    },
    batch: <T>(statements: D1PreparedStatement[]) => {
      counter.queries += 1
      return env.DB.batch<T>(statements)
    },
  })
  return { db: createDb(d1), counter }
}

const aino: TenancyFields = {
  tenantName: 'Aino Koski',
  tenantPhone: null,
  tenantEmail: null,
  contractType: 'open_ended',
  contractMade: '2026-10-01',
  validFrom: '2026-10-01',
  termEnd: null,
  dueDay: 5,
}

/** A flat of annika's whose details are filled in; with a tenant, its rent is unpaid. */
async function addFlat(
  streetAddress: string,
  options: { tenant?: boolean; charges?: boolean } = {},
) {
  const flat = await propertyRepository(db).create(
    'annika',
    {
      streetAddress,
      postcode: '33100',
      city: 'Tampere',
      roomCount: 2,
      floorArea: 485,
      housingCompanyName: 'As Oy Kuusikuja',
      businessId: '2345678-0',
      apartmentNumber: 'B 12',
    },
    now,
    '2026-01-01',
  )
  if (options.charges !== false) {
    await recurringAmountRepository(db).setAmount({
      propertyId: flat.id,
      actorId: 'annika',
      latestStart: null,
      from: '2026-01-01',
      kind: 'maintenance_charge',
      amount: 25000,
    })
  }
  if (options.tenant) {
    const tenancy =
      (await tenancyRepository(db).create('annika', flat.id, aino, now)) ?? ''
    await tenancyRepository(db).setRent({
      actorId: 'annika',
      propertyId: flat.id,
      tenancyId: tenancy,
      amount: 89000,
      from: '2026-10-01',
      latestStart: null,
    })
  }
  return flat.id
}

const kinds = async (userId: string) =>
  (await getAttention(deps(userId))).items.map(
    (item) => `${item.kind}:${item.streetAddress}`,
  )

beforeEach(async () => {
  await emptyTables(
    'rent_payments',
    'tenancies',
    'recurring_amounts',
    'financing_treatments',
    'ownership_periods',
    'property_access',
    'properties',
    'plus_subscriptions',
    'user',
  )
  for (const id of ['annika', 'jussi', 'liisa', 'stranger']) {
    await addTestUser(id)
  }
})

describe('What needs attention', () => {
  test('lists a free owner’s items with today in Finland', async () => {
    await addFlat('Kuusikuja 3 B 12', { tenant: true })
    const view = await getAttention(deps('annika'))
    expect(view.today).toBe('2026-11-22')
    expect(view.items).toMatchObject([
      {
        kind: 'rent_unpaid',
        tenants: [tenantNamed('Aino Koski')],
        months: ['2026-10', '2026-11'],
        missing: 178000,
      },
    ])
  })

  test('lists a flat without charges', async () => {
    await addFlat('Kuusikuja 3 B 12', { charges: false })
    expect(await kinds('annika')).toEqual(['charges_missing:Kuusikuja 3 B 12'])
  })

  test('names no month before the ownership in the treatment item', async () => {
    // Owned from January 2026, the charge from October 2025.
    const flat = await addFlat('Kuusikuja 3 B 12')
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO financing_charges (id, property_id, name) VALUES ('f1', ?, 'Putkiremontti')",
      ).bind(flat),
      env.DB.prepare(
        "INSERT INTO recurring_amounts (id, property_id, kind, financing_charge_id, amount, valid_from) VALUES ('a1', ?, 'financing_charge', 'f1', 12000, '2025-10-01')",
      ).bind(flat),
    ])
    const { items } = await getAttention(deps('annika'))
    expect(items).toMatchObject([{ kind: 'treatment_not_set' }])
    expect(items[0].kind === 'treatment_not_set' && items[0].months[0]).toBe(
      '2026-01',
    )
  })

  test('gives a member with recording rights the flat’s items and one without none', async () => {
    const flat = await addFlat('Kuusikuja 3 B 12', { tenant: true })
    for (const [user, granted] of [
      ['liisa', 1],
      ['jussi', null],
    ] as const) {
      await env.DB.prepare(
        "INSERT INTO property_access (property_id, user_id, role, created_at, recording_granted_at) VALUES (?, ?, 'member', 0, ?)",
      )
        .bind(flat, user, granted)
        .run()
    }
    expect(await kinds('liisa')).toEqual(['rent_unpaid:Kuusikuja 3 B 12'])
    expect(await kinds('jussi')).toEqual([])
  })

  test('leaves a stranger out', async () => {
    await addFlat('Kuusikuja 3 B 12', { tenant: true })
    expect(await kinds('stranger')).toEqual([])
  })

  test('leaves out a read-only flat over the free tier’s limit', async () => {
    // Both flats were added with Plus, which then ended.
    await grantPlus('annika')
    const kept = await addFlat('Kuusikuja 3 B 12', { tenant: true })
    await addFlat('Koivupolku 7 A 4', { tenant: true })
    await removePlus('annika')
    await env.DB.prepare(
      'UPDATE property_access SET kept_active_at = NULL',
    ).run()
    await env.DB.prepare(
      'UPDATE property_access SET kept_active_at = 1 WHERE property_id = ? AND user_id = ?',
    )
      .bind(kept, 'annika')
      .run()
    expect(await kinds('annika')).toEqual(['rent_unpaid:Kuusikuja 3 B 12'])
  })

  test('leaves out an archived flat', async () => {
    const flat = await addFlat('Koivupolku 7 A 4', { tenant: true })
    await propertyRepository(db).setArchived('annika', flat, now)
    expect(await kinds('annika')).toEqual([])
  })
})

describe('Loading what needs attention', () => {
  /**
   * `getAttention`'s part of the 40 queries a page load of the flats list may
   * make (src/routes/index.server.test.ts).
   */
  const QUERIES = 16

  /**
   * Let flats, straight into the database: a tenant each, with a rent and a
   * fee since October, so every read of a tenancy's periods has rows.
   */
  async function addFlats(count: number) {
    await grantPlus('annika')
    const statements: D1PreparedStatement[] = []
    for (let n = 0; n < count; n += 1) {
      const id = `flat-${String(n)}`
      statements.push(
        env.DB.prepare(
          "INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at) VALUES (?, ?, '33100', 'Tampere', 2, 485, 0, 0)",
        ).bind(id, `Kuusikuja ${String(n + 1)}`),
        env.DB.prepare(
          "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'annika', 'owner', 0)",
        ).bind(id),
        env.DB.prepare(
          "INSERT INTO tenancies (id, property_id, tenant_name, contract_type, contract_made, valid_from, due_day, created_by, created_at, updated_at) VALUES (?, ?, 'Aino Koski', 'open_ended', '2026-10-01', '2026-10-01', 5, 'annika', 0, 0)",
        ).bind(`tenancy-${id}`, id),
        env.DB.prepare(
          "INSERT INTO tenancy_rents (id, tenancy_id, amount, valid_from) VALUES (?, ?, 89000, '2026-10-01')",
        ).bind(`rent-${id}`, `tenancy-${id}`),
        env.DB.prepare(
          "INSERT INTO tenant_fees (id, tenancy_id, kind, basis) VALUES (?, ?, 'parking', 'fixed')",
        ).bind(`fee-${id}`, `tenancy-${id}`),
        env.DB.prepare(
          "INSERT INTO tenant_fee_amounts (id, tenant_fee_id, amount, valid_from) VALUES (?, ?, 2000, '2026-10-01')",
        ).bind(`amount-${id}`, `fee-${id}`),
      )
    }
    await env.DB.batch(statements)
  }

  test('the number of queries does not grow with the flats', async () => {
    await addFlats(1)
    const single = countingDb()
    await getAttention(deps('annika', single.db))
    await env.DB.prepare('DELETE FROM property_access').run()
    await env.DB.prepare('DELETE FROM properties').run()
    await addFlats(90)
    const many = countingDb()
    const view = await getAttention(deps('annika', many.db))
    // The rent, the charges and the housing company details of each flat; the
    // rent and the fee of two months were read for all of them.
    expect(view.items).toHaveLength(270)
    const unpaid = view.items.filter((item) => item.kind === 'rent_unpaid')
    expect(unpaid).toHaveLength(90)
    expect(new Set(unpaid.map((item) => item.missing))).toEqual(
      new Set([2 * (89000 + 2000)]),
    )
    expect(many.counter.queries).toBe(single.counter.queries)
    expect(single.counter.queries).toBeLessThanOrEqual(QUERIES)
  })
})
