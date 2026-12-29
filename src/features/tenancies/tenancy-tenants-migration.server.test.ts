// The first tenants of migration 0039 (openspec: tenancies, "Existing
// tenancies get their tenant"). The test database already has every
// migration, so the test stores tenancies as the previous version did and
// runs the migration's statement on them.
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, inject, test } from 'vitest'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { fullName, splitName } from '#/lib/tenant-names'
import { createDb } from '#/server/platform/db.server'
import { addTestUser, emptyTables } from '#/test/users.server'
import { tenancyRepository } from './tenancy.repository.server'

const db = createDb(env.DB)
const now = new Date(Date.UTC(2026, 11, 29, 12, 0, 0))

const migration = inject('d1Migrations').find((m) => m.name.startsWith('0039_'))
const give = (migration?.queries ?? []).filter((query) =>
  query.includes('INSERT INTO `tenancy_tenants`'),
)

let flat = ''
let counter = 0

beforeEach(async () => {
  await emptyTables(
    'tenancy_tenants',
    'tenancies',
    'ownership_periods',
    'property_access',
    'properties',
    'user',
  )
  await addTestUser('annika')
  flat = (
    await propertyRepository(db).create(
      'annika',
      {
        streetAddress: 'Kuusikuja 3 B 12',
        postcode: '33100',
        city: 'Tampere',
        roomCount: 2,
        floorArea: 485,
      },
      now,
      '2024-01-01',
    )
  ).id
  counter = 0
})

/** Stores a tenancy the way the previous version did: one name, no rows. */
async function storeTenancy(
  name: string,
  phone: string | null = null,
  email: string | null = null,
): Promise<string> {
  const id = crypto.randomUUID()
  const from = `20${String(10 + counter)}-03-01`
  const to = `20${String(10 + counter)}-12-31`
  counter += 1
  await env.DB.prepare(
    "INSERT INTO tenancies (id, property_id, tenant_name, tenant_phone, tenant_email, contract_type, contract_made, valid_from, valid_to, due_day, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'fixed_term', ?, ?, ?, 5, 'annika', ?, ?)",
  )
    .bind(
      id,
      flat,
      name,
      phone,
      email,
      from,
      from,
      to,
      now.getTime(),
      now.getTime(),
    )
    .run()
  return id
}

async function migrate() {
  for (const query of give) {
    await env.DB.prepare(query).run()
  }
}

const tenantsOf = async (id: string) =>
  (await tenancyRepository(db).get(id))?.tenants

describe('Existing tenancies get their tenant', () => {
  test('the migration has its insert statement', () => {
    expect(give).toHaveLength(1)
  })

  test('An existing tenancy’s name is divided', async () => {
    const id = await storeTenancy('Aino Maria Koski', '040 123 4567')
    await migrate()
    const { results } = await env.DB.prepare(
      'SELECT position, first_name, last_name, phone, email FROM tenancy_tenants WHERE tenancy_id = ?',
    )
      .bind(id)
      .all()
    expect(results).toEqual([
      {
        position: 0,
        first_name: 'Aino',
        last_name: 'Maria Koski',
        phone: '040 123 4567',
        email: null,
      },
    ])
  })

  test('An existing name without a space', async () => {
    const id = await storeTenancy('Aino')
    await migrate()
    expect(await tenantsOf(id)).toEqual([
      { firstName: 'Aino', lastName: null, phone: null, email: null },
    ])
    const { results } = await env.DB.prepare(
      'SELECT 1 FROM tenancy_tenants WHERE tenancy_id = ?',
    )
      .bind(id)
      .all()
    expect(results).toHaveLength(1)
  })

  test('Two people in one name stay one tenant', async () => {
    const id = await storeTenancy('Aino ja Mikko Koski')
    await migrate()
    const tenants = (await tenantsOf(id)) ?? []
    expect(tenants).toHaveLength(1)
    expect(fullName(tenants[0])).toBe('Aino ja Mikko Koski')
  })

  test('A tenancy stored by the previous version', async () => {
    const id = await storeTenancy('Sara Niemi', null, 'sara@example.com')
    // No migration run on it: it has no rows of its own.
    expect(await tenantsOf(id)).toEqual([
      {
        firstName: 'Sara',
        lastName: 'Niemi',
        phone: null,
        email: 'sara@example.com',
      },
    ])
  })

  test('the migration and splitName divide the same names', async () => {
    const names = [
      'Aino Koski',
      'Aino Maria Koski',
      'Aino',
      '  Aino   Koski ',
      'Aino ja Mikko Koski',
      'Åsa Öberg',
    ]
    const ids = new Map<string, string>()
    for (const name of names) {
      ids.set(name, await storeTenancy(name))
    }
    await migrate()
    for (const [name, id] of ids) {
      const stored = await env.DB.prepare(
        'SELECT first_name, last_name FROM tenancy_tenants WHERE tenancy_id = ?',
      )
        .bind(id)
        .first<{ first_name: string; last_name: string | null }>()
      if (stored === null) {
        throw new Error(`No tenant for ${name}`)
      }
      expect({
        firstName: stored.first_name,
        lastName: stored.last_name,
      }).toEqual(splitName(name))
    }
  })
})
