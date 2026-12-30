import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { propertyRepository } from '#/features/properties/property.repository.server'
import {
  tenancyRepository,
  type TenancyFields,
} from '#/features/tenancies/tenancy.repository.server'
import { createDb } from '#/server/platform/db.server'
import { grantPlus } from '#/test/plus'
import { tenantNamed } from '#/test/tenants'
import { addTestUser, emptyTables } from '#/test/users.server'
import type { TermsWrite } from './terms'
import { rentIncreaseTermsRepository } from './terms.repository.server'

const db = createDb(env.DB)
const repo = rentIncreaseTermsRepository(db)
const now = new Date(Date.UTC(2026, 11, 30, 12, 0, 0))

const details = {
  streetAddress: 'Kuusikuja 3 B 12',
  postcode: '33100',
  city: 'Tampere',
  roomCount: 2 as const,
  floorArea: 485,
}

const aino: TenancyFields = {
  tenants: [tenantNamed('Aino Koski')],
  contractType: 'open_ended',
  contractMade: '2023-12-01',
  validFrom: '2024-01-01',
  termEnd: null,
  dueDay: 5,
}

const indexTerms: TermsWrite = {
  reviewMonth: 1,
  firstYear: 2028,
  method: 'index',
  percentage: null,
  referenceMonth: '2023-12-01',
  referenceFigure: 2316,
  referenceRent: 90000,
}

const percentageTerms: TermsWrite = {
  reviewMonth: 1,
  firstYear: 2028,
  method: 'percentage',
  percentage: 300,
  referenceMonth: null,
  referenceFigure: null,
  referenceRent: null,
}

let flat = ''
let other = ''
let tenancy = ''

beforeEach(async () => {
  await emptyTables(
    'tenancies',
    'recurring_amounts',
    'ownership_periods',
    'property_access',
    'properties',
    'user',
  )
  await addTestUser('annika')
  await addTestUser('jussi')
  await grantPlus('annika')
  flat = (
    await propertyRepository(db).create('annika', details, now, '2024-01-01')
  ).id
  other = (
    await propertyRepository(db).create('annika', details, now, '2024-01-01')
  ).id
  await env.DB.prepare(
    "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'jussi', 'member', ?)",
  )
    .bind(flat, now.getTime())
    .run()
  tenancy =
    (await tenancyRepository(db).create('annika', flat, aino, now)) ?? ''
})

describe("A tenancy's rent increase terms", () => {
  test('Index terms are stored', async () => {
    expect(await repo.upsert('annika', flat, tenancy, indexTerms, now)).toBe(
      'added',
    )
    expect((await repo.forTenancies([tenancy]))[tenancy]).toEqual({
      tenancyId: tenancy,
      ...indexTerms,
    })
  })

  test('Percentage terms keep no index values', async () => {
    await repo.upsert('annika', flat, tenancy, indexTerms, now)
    expect(
      await repo.upsert('annika', flat, tenancy, percentageTerms, now),
    ).toBe('edited')
    expect((await repo.forTenancies([tenancy]))[tenancy]).toEqual({
      tenancyId: tenancy,
      ...percentageTerms,
    })
    const rows = await env.DB.prepare(
      'SELECT created_by, created_at, updated_at FROM rent_increase_terms',
    ).all()
    expect(rows.results).toHaveLength(1)
  })

  test('editing keeps who added the terms and when', async () => {
    await repo.upsert('annika', flat, tenancy, indexTerms, now)
    const later = new Date(now.getTime() + 60_000)
    await repo.upsert('annika', flat, tenancy, percentageTerms, later)
    const row = await env.DB.prepare(
      'SELECT created_at, updated_at FROM rent_increase_terms',
    ).first()
    expect(row).toEqual({
      created_at: now.getTime(),
      updated_at: later.getTime(),
    })
  })

  test('a member, a tenancy of another flat and a stranger write nothing', async () => {
    expect(await repo.upsert('jussi', flat, tenancy, indexTerms, now)).toBe(
      null,
    )
    expect(await repo.upsert('annika', other, tenancy, indexTerms, now)).toBe(
      null,
    )
    expect(await repo.forTenancies([tenancy])).toEqual({})
    await repo.upsert('annika', flat, tenancy, indexTerms, now)
    expect(await repo.remove('jussi', flat, tenancy)).toBe(false)
    expect(await repo.remove('annika', other, tenancy)).toBe(false)
    expect(Object.keys(await repo.forTenancies([tenancy]))).toEqual([tenancy])
  })

  test('removing deletes the terms, once', async () => {
    await repo.upsert('annika', flat, tenancy, indexTerms, now)
    expect(await repo.remove('annika', flat, tenancy)).toBe(true)
    expect(await repo.remove('annika', flat, tenancy)).toBe(false)
    expect(await repo.forTenancies([tenancy])).toEqual({})
  })

  test('a row that does not match its method is refused by the database', async () => {
    const insert = (values: string) =>
      env.DB.prepare(
        `INSERT INTO rent_increase_terms (id, tenancy_id, review_month, first_year, method, percentage, reference_month, reference_figure, reference_rent, created_by, created_at, updated_at)
         VALUES ('x', ?, 1, 2028, ${values}, 'annika', 0, 0)`,
      )
        .bind(tenancy)
        .run()
    // An index without its figure, a percentage with an index value, and
    // another method with a value.
    await expect(
      insert("'index', NULL, '2023-12-01', NULL, 90000"),
    ).rejects.toThrow()
    await expect(
      insert("'percentage', 300, '2023-12-01', NULL, NULL"),
    ).rejects.toThrow()
    await expect(insert("'other', 300, NULL, NULL, NULL")).rejects.toThrow()
    await expect(
      insert("'other', NULL, NULL, NULL, NULL"),
    ).resolves.toBeDefined()
  })

  test('The terms go with the tenancy', async () => {
    await repo.upsert('annika', flat, tenancy, indexTerms, now)
    expect(
      await tenancyRepository(db).removeMistaken('annika', flat, tenancy),
    ).toBeTruthy()
    expect(await repo.forTenancies([tenancy])).toEqual({})
  })
})
