// The column `contract_pending` of migration 0038 (openspec: tenancies,
// "Existing tenancies have their contract made"). A row stored as the
// previous version did, without the column, must read as made.
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, inject, test } from 'vitest'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { createDb } from '#/server/platform/db.server'
import { addTestUser, emptyTables } from '#/test/users.server'
import { tenancyRepository } from './tenancy.repository.server'

const db = createDb(env.DB)
const now = new Date(Date.UTC(2026, 10, 22, 12, 0, 0))

const migration = inject('d1Migrations').find((m) => m.name.startsWith('0038_'))

let flat = ''

beforeEach(async () => {
  await emptyTables(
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
})

describe('Existing tenancies have their contract made', () => {
  test('the migration only adds the column', () => {
    expect(migration?.queries.join(' ')).toMatch(
      /^ALTER TABLE `tenancies` ADD `contract_pending` integer DEFAULT false NOT NULL;?$/,
    )
  })

  test('A tenancy from before keeps its date', async () => {
    const id = crypto.randomUUID()
    // The previous schema's insert: no `contract_pending`.
    await env.DB.prepare(
      "INSERT INTO tenancies (id, property_id, tenant_name, contract_type, contract_made, valid_from, due_day, created_by, created_at, updated_at) VALUES (?, ?, 'Aino Koski', 'open_ended', '2025-02-12', '2025-03-01', 5, 'annika', ?, ?)",
    )
      .bind(id, flat, now.getTime(), now.getTime())
      .run()
    expect((await tenancyRepository(db).get(id))?.contractMade).toBe(
      '2025-02-12',
    )
  })
})
