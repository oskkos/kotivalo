// The insert of migration 0040, which gives a tenant to any tenancy that has
// none before the old columns are dropped (openspec: drop-old-tenant-columns).
// A one-time step, so it has no scenario. The test database already has the
// migration, so the test puts the old columns back in its own database, stores
// tenancies as the version before did, runs the insert and drops them again.
import { env } from 'cloudflare:workers'
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  inject,
  test,
} from 'vitest'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { createDb } from '#/server/platform/db.server'
import { addTestUser, emptyTables } from '#/test/users.server'
import { splitName } from '#/test/tenants'
import { tenancyRepository } from './tenancy.repository.server'

const db = createDb(env.DB)
const now = new Date(Date.UTC(2026, 11, 30, 12, 0, 0))

const migration = inject('d1Migrations').find((m) => m.name.startsWith('0040_'))
const give = (migration?.queries ?? []).filter((query) =>
  query.includes('INSERT INTO `tenancy_tenants`'),
)

const OLD_COLUMNS = ['tenant_name', 'tenant_phone', 'tenant_email']

beforeAll(async () => {
  await env.DB.prepare(
    "ALTER TABLE tenancies ADD COLUMN tenant_name text NOT NULL DEFAULT ''",
  ).run()
  await env.DB.prepare(
    'ALTER TABLE tenancies ADD COLUMN tenant_phone text',
  ).run()
  await env.DB.prepare(
    'ALTER TABLE tenancies ADD COLUMN tenant_email text',
  ).run()
})

afterAll(async () => {
  for (const column of OLD_COLUMNS) {
    await env.DB.prepare(`ALTER TABLE tenancies DROP COLUMN ${column}`).run()
  }
})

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

/** Stores a tenancy the way an old version did: one name, and no rows. */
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

describe('The insert of the migration that drops the old tenant columns', () => {
  test('the migration has its insert statement', () => {
    expect(give).toHaveLength(1)
  })

  test('a tenancy without tenants gets its name divided, with phone and email', async () => {
    const id = await storeTenancy(
      'Aino Maria Koski',
      '040 123 4567',
      'aino@example.com',
    )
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
        email: 'aino@example.com',
      },
    ])
  })

  test('a name without a space is a first name', async () => {
    const id = await storeTenancy('Aino')
    await migrate()
    expect(await tenantsOf(id)).toEqual([
      { firstName: 'Aino', lastName: null, phone: null, email: null },
    ])
  })

  test('the insert and splitName divide the same names', async () => {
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
      const tenants = (await tenantsOf(id)) ?? []
      expect(tenants).toHaveLength(1)
      expect({
        firstName: tenants[0].firstName,
        lastName: tenants[0].lastName,
      }).toEqual(splitName(name))
    }
  })

  test('a tenancy that has tenants gets no second one', async () => {
    const id = await storeTenancy('Old Name')
    await env.DB.prepare(
      "INSERT INTO tenancy_tenants (id, tenancy_id, position, first_name, last_name) VALUES ('t-1', ?, 0, 'Sara', 'Niemi')",
    )
      .bind(id)
      .run()
    await migrate()
    expect(await tenantsOf(id)).toEqual([
      { firstName: 'Sara', lastName: 'Niemi', phone: null, email: null },
    ])
  })
})
