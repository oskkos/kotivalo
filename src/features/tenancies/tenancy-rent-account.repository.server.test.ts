import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { createDb } from '#/server/platform/db.server'
import { grantPlus, removePlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import {
  tenancyRepository,
  type TenancyFields,
} from './tenancy.repository.server'
import { tenantNamed } from '#/test/tenants'

const db = createDb(env.DB)
const repo = tenancyRepository(db)
const now = new Date(Date.UTC(2026, 11, 18, 12, 0, 0))

const aino: TenancyFields = {
  tenants: [tenantNamed('Aino Koski')],

  contractType: 'open_ended',
  contractMade: '2026-01-10',
  validFrom: '2026-02-01',
  termEnd: null,
  dueDay: 5,
}
const pekka: TenancyFields = {
  ...aino,
  tenants: [tenantNamed('Pekka Virtanen')],
  contractMade: '2024-01-10',
  validFrom: '2024-02-01',
}

let flat = ''
let ainoId = ''
let pekkaId = ''

function write(
  tenancyId: string,
  fields: { iban?: string; holder?: string; candidate?: string } = {},
  actorId = 'annika',
  propertyId = flat,
) {
  return repo.setRentAccount({
    actorId,
    propertyId,
    tenancyId,
    iban: fields.iban ?? 'FI2112345600000785',
    holder: fields.holder ?? 'Annika Laine',
    candidate: fields.candidate ?? '482039152',
    now,
  })
}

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
    await propertyRepository(db).create(
      'annika',
      {
        streetAddress: 'Kuusikuja 3 B 12',
        postcode: '00100',
        city: 'Helsinki',
        roomCount: 2,
        floorArea: 485,
      },
      now,
      '2024-01-01',
    )
  ).id
  await env.DB.prepare(
    "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'jussi', 'owner', ?)",
  )
    .bind(flat, now.getTime())
    .run()
  pekkaId = (await repo.create('annika', flat, pekka, now)) ?? ''
  await repo.end(
    'annika',
    flat,
    pekkaId,
    {
      noticeGivenBy: 'tenant',
      noticeDate: '2026-01-05',
      lastDay: '2026-01-31',
    },
    now,
  )
  ainoId = (await repo.create('annika', flat, aino, now)) ?? ''
})

describe("A tenancy's rent account and reference", () => {
  test('a tenancy has no account at first', async () => {
    expect(await repo.rentAccount(ainoId)).toBeNull()
  })

  test('setting the account gives the reference', async () => {
    expect(await write(ainoId)).toEqual({
      result: 'applied',
      reference: '482039152',
    })
    expect(await repo.rentAccount(ainoId)).toEqual({
      iban: 'FI2112345600000785',
      holder: 'Annika Laine',
      reference: '482039152',
    })
  })

  test('the reference stays on a second save', async () => {
    await write(ainoId)
    expect(
      await write(ainoId, {
        iban: 'FI4950009420028730',
        candidate: '111111114',
      }),
    ).toEqual({ result: 'applied', reference: '482039152' })
    expect(await repo.rentAccount(ainoId)).toMatchObject({
      iban: 'FI4950009420028730',
      reference: '482039152',
    })
  })

  test('two saves in a race agree on one reference', async () => {
    const [a, b] = await Promise.all([
      write(ainoId, { candidate: '111111114' }),
      write(ainoId, { candidate: '222222226' }),
    ])
    const account = await repo.rentAccount(ainoId)
    expect(a).toMatchObject({
      result: 'applied',
      reference: account?.reference,
    })
    expect(b).toMatchObject({
      result: 'applied',
      reference: account?.reference,
    })
  })

  test('a reference in use is refused and nothing is saved', async () => {
    await write(pekkaId)
    expect(await write(ainoId)).toEqual({ result: 'reference_taken' })
    expect(await repo.rentAccount(ainoId)).toBeNull()
    expect(await write(ainoId, { candidate: '222222226' })).toEqual({
      result: 'applied',
      reference: '222222226',
    })
  })

  test("changing one tenancy's account keeps the other's", async () => {
    await write(pekkaId)
    await write(ainoId, { candidate: '222222226' })
    await write(ainoId, { iban: 'FI4950009420028730', holder: 'Jussi' })
    expect(await repo.rentAccount(pekkaId)).toMatchObject({
      iban: 'FI2112345600000785',
      holder: 'Annika Laine',
    })
  })

  test('only an owner of a flat Plus covers saves it', async () => {
    await addTestUser('matti')
    await env.DB.prepare(
      "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'matti', 'member', ?)",
    )
      .bind(flat, now.getTime())
      .run()
    expect(await write(ainoId, {}, 'matti')).toEqual({ result: 'not_applied' })
    expect(await write(ainoId, {}, 'nobody')).toEqual({ result: 'not_applied' })
  })

  test('nothing is saved on a flat no Plus covers', async () => {
    await removePlus('annika')
    expect(await write(ainoId)).toEqual({ result: 'not_applied' })
    expect(await repo.rentAccount(ainoId)).toBeNull()
  })

  test("the latest account of the flat's other tenancies", async () => {
    expect(await repo.latestRentAccount(flat, ainoId)).toBeNull()
    await write(pekkaId)
    expect(await repo.latestRentAccount(flat, ainoId)).toEqual({
      iban: 'FI2112345600000785',
      holder: 'Annika Laine',
    })
    expect(await repo.latestRentAccount(flat, pekkaId)).toBeNull()
  })
})
