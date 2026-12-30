import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { fullName } from '#/lib/tenant-names'
import { createDb } from '#/server/platform/db.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import {
  tenancyRepository,
  type TenancyFields,
} from './tenancy.repository.server'
import { tenantNamed } from '#/test/tenants'
import { tenantNames } from '#/lib/tenant-names'

const anId = expect.any(String) as string

const db = createDb(env.DB)
const repo = tenancyRepository(db)
const now = new Date(Date.UTC(2026, 10, 22, 12, 0, 0))

let flat = ''
let other = ''

const details = {
  streetAddress: 'Kuusikuja 3 B 12',
  postcode: '33100',
  city: 'Tampere',
  roomCount: 2 as const,
  floorArea: 485,
}

const aino: TenancyFields = {
  tenants: [
    {
      ...tenantNamed('Aino Koski'),
      phone: '040 123 4567',
      email: 'aino@example.com',
    },
  ],

  contractType: 'open_ended',
  contractMade: '2025-02-12',
  validFrom: '2025-03-01',
  termEnd: null,
  dueDay: 5,
}

const fixed = (from: string, to: string): TenancyFields => ({
  ...aino,
  tenants: [tenantNamed('Mikko Lehtinen')],
  contractType: 'fixed_term',
  contractMade: from,
  validFrom: from,
  termEnd: to,
})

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
  await addTestUser('matti')
  // Several flats of one owner: Plus lifts the free tier's limit.
  await grantPlus('annika')
  flat = (
    await propertyRepository(db).create('annika', details, now, '2025-03-01')
  ).id
  other = (
    await propertyRepository(db).create('annika', details, now, '2025-03-01')
  ).id
  await env.DB.prepare(
    "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'matti', 'member', ?)",
  )
    .bind(flat, now.getTime())
    .run()
})

describe('The tenancy repository', () => {
  test("lists a flat's tenancies newest first, leaving other flats out", async () => {
    await repo.create('annika', flat, fixed('2023-06-01', '2025-02-28'), now)
    await repo.create('annika', flat, aino, now)
    await repo.create('annika', other, aino, now)
    const list = await repo.forProperty(flat)
    expect(list.map((t) => tenantNames(t.tenants))).toEqual([
      'Aino Koski',
      'Mikko Lehtinen',
    ])
    expect(list[0]).toMatchObject({
      validTo: null,
      noticeGivenBy: null,
      dueDay: 5,
      tenants: [{ email: 'aino@example.com' }],
    })
    expect(list[1]?.validTo).toBe('2025-02-28')
  })

  test('a contract not made reads as no date, and the stored placeholder is never read', async () => {
    const id = await repo.create(
      'annika',
      flat,
      { ...aino, contractMade: null },
      now,
    )
    expect(id).not.toBeNull()
    expect((await repo.get(id ?? ''))?.contractMade).toBeNull()
    expect((await repo.forProperty(flat))[0]?.contractMade).toBeNull()
    // The placeholder is the day it was stored, in Finland.
    const row = await env.DB.prepare(
      'SELECT contract_made AS made, contract_pending AS pending FROM tenancies WHERE id = ?',
    )
      .bind(id)
      .first()
    expect(row).toEqual({ made: '2026-11-22', pending: 1 })
  })

  test('marking a contract made applies once, and only for someone who may record', async () => {
    const id =
      (await repo.create(
        'annika',
        flat,
        { ...aino, contractMade: null },
        now,
      )) ?? ''
    expect(
      await repo.markContractMade('matti', flat, id, '2026-11-20', now),
    ).toBe(false)
    expect(
      await repo.markContractMade('annika', flat, id, '2026-11-20', now),
    ).toBe(true)
    expect((await repo.get(id))?.contractMade).toBe('2026-11-20')
    expect(
      await repo.markContractMade('annika', flat, id, '2026-11-21', now),
    ).toBe(false)
    expect((await repo.get(id))?.contractMade).toBe('2026-11-20')
  })

  test('an overlapping insert writes nothing, also against an earlier tenancy', async () => {
    await repo.create('annika', flat, fixed('2025-01-01', '2025-12-31'), now)
    expect(
      await repo.create('annika', flat, fixed('2025-12-31', '2026-06-30'), now),
    ).toBeNull()
    expect(
      await repo.create('annika', flat, fixed('2024-06-01', '2025-01-01'), now),
    ).toBeNull()
    expect(
      await repo.create('annika', flat, fixed('2024-01-01', '2024-12-31'), now),
    ).not.toBeNull()
    expect(await repo.create('annika', flat, aino, now)).toBeNull()
    expect(await repo.forProperty(flat)).toHaveLength(2)
  })

  test('nothing can follow an open-ended tenancy that runs', async () => {
    await repo.create('annika', flat, aino, now)
    expect(
      await repo.create('annika', flat, fixed('2030-01-01', '2030-12-31'), now),
    ).toBeNull()
  })

  test("a member's writes write nothing", async () => {
    expect(await repo.create('matti', flat, aino, now)).toBeNull()
    const id = await repo.create('annika', flat, aino, now)
    expect(id).not.toBeNull()
    const tenancyId = id ?? ''
    expect(
      await repo.update(
        'matti',
        flat,
        tenancyId,
        { ...aino, tenants: [{ ...aino.tenants[0], phone: '040 765 4321' }] },
        { validTo: null, expectedValidTo: null },
        now,
      ),
    ).toBe(false)
    expect(
      await repo.end(
        'matti',
        flat,
        tenancyId,
        {
          noticeGivenBy: 'tenant',
          noticeDate: '2026-11-22',
          lastDay: '2026-12-31',
        },
        now,
      ),
    ).toBe(false)
    expect((await repo.get(tenancyId))?.tenants[0].phone).toBe('040 123 4567')
  })

  test('an update that would overlap writes nothing', async () => {
    await repo.create('annika', flat, fixed('2023-06-01', '2025-02-28'), now)
    const id = (await repo.create('annika', flat, aino, now)) ?? ''
    expect(
      await repo.update(
        'annika',
        flat,
        id,
        { ...aino, validFrom: '2025-02-15' },
        { validTo: null, expectedValidTo: null },
        now,
      ),
    ).toBe(false)
    expect(
      await repo.update(
        'annika',
        flat,
        id,
        { ...aino, tenants: [{ ...aino.tenants[0], phone: '040 765 4321' }] },
        { validTo: null, expectedValidTo: null },
        now,
      ),
    ).toBe(true)
    expect((await repo.get(id))?.tenants[0].phone).toBe('040 765 4321')
  })

  test('ending and cancelling set and restore the last day', async () => {
    const open = (await repo.create('annika', flat, aino, now)) ?? ''
    const ending = {
      noticeGivenBy: 'tenant' as const,
      noticeDate: '2026-11-22',
      lastDay: '2026-12-31',
    }
    expect(await repo.end('annika', flat, open, ending, now)).toBe(true)
    expect(await repo.end('annika', flat, open, ending, now)).toBe(false)
    expect(await repo.get(open)).toMatchObject({
      validTo: '2026-12-31',
      noticeGivenBy: 'tenant',
      noticeDate: '2026-11-22',
    })
    const stored = await repo.get(open)
    expect(stored).not.toBeNull()
    if (!stored) {
      return
    }
    expect(await repo.cancelEnding('annika', flat, stored, now)).toBe(true)
    expect(await repo.get(open)).toMatchObject({
      validTo: null,
      noticeGivenBy: null,
      noticeDate: null,
    })

    const term = fixed('2027-01-01', '2027-12-31')
    const fixedId = (await repo.create('annika', other, term, now)) ?? ''
    await repo.end(
      'annika',
      other,
      fixedId,
      {
        noticeGivenBy: 'agreed',
        noticeDate: '2027-05-15',
        lastDay: '2027-06-30',
      },
      now,
    )
    const ended = await repo.get(fixedId)
    expect(ended?.validTo).toBe('2027-06-30')
    if (!ended) {
      return
    }
    expect(await repo.cancelEnding('annika', other, ended, now)).toBe(true)
    expect((await repo.get(fixedId))?.validTo).toBe('2027-12-31')
  })

  test('cancelling writes nothing when a later tenancy follows', async () => {
    const open = (await repo.create('annika', flat, aino, now)) ?? ''
    await repo.end(
      'annika',
      flat,
      open,
      {
        noticeGivenBy: 'tenant',
        noticeDate: '2026-11-22',
        lastDay: '2026-12-31',
      },
      now,
    )
    await repo.create('annika', flat, fixed('2027-01-01', '2027-12-31'), now)
    const stored = await repo.get(open)
    if (!stored) {
      throw new Error('missing tenancy')
    }
    expect(await repo.cancelEnding('annika', flat, stored, now)).toBe(false)
  })

  test('the current tenancies of several flats leave out ended ones', async () => {
    await repo.create('annika', flat, fixed('2023-06-01', '2025-02-28'), now)
    await repo.create('annika', flat, aino, now)
    await repo.create('annika', other, fixed('2027-01-01', '2027-12-31'), now)
    const current = await repo.currentFor([flat, other], '2026-11-22')
    expect(current.map((t) => [t.propertyId, t.validFrom])).toEqual([
      [flat, '2025-03-01'],
      [other, '2027-01-01'],
    ])
    expect(await repo.currentFor([], '2026-11-22')).toEqual([])
  })

  test('the rent goes in with a new tenancy, and only if the tenancy did', async () => {
    await repo.create('annika', flat, aino, now)
    const refused = await repo.createWithRent(
      'annika',
      flat,
      fixed('2027-01-15', '2027-12-31'),
      91000,
      now,
    )
    expect(refused).toEqual({ outcome: 'overlaps' })
    const left = await env.DB.prepare(
      'SELECT count(*) AS n FROM tenancy_rents',
    ).first<{ n: number }>()
    expect(left?.n).toBe(0)

    const added = await repo.createWithRent(
      'annika',
      other,
      fixed('2027-01-15', '2027-12-31'),
      91000,
      now,
    )
    expect(added.outcome).toBe('created')
    const id = added.outcome === 'created' ? added.id : ''
    expect((await repo.rentsFor([id]))[id]).toEqual([
      { validFrom: '2027-01-15', validTo: null, value: 91000 },
    ])
  })

  test('an earlier tenancy with its ending goes in before a later one', async () => {
    await repo.create('annika', flat, aino, now)
    const pekka = {
      ...aino,
      tenants: [tenantNamed('Pekka Virtanen')],
      validFrom: '2023-06-01',
    }
    // Without the ending it runs indefinitely and overlaps Aino's.
    expect(
      await repo.createWithRent('annika', flat, pekka, 82000, now),
    ).toEqual({
      outcome: 'overlaps',
    })
    const ending = {
      noticeGivenBy: 'tenant' as const,
      noticeDate: '2025-01-20',
      lastDay: '2025-02-28',
    }
    const added = await repo.createWithRent(
      'annika',
      flat,
      pekka,
      82000,
      now,
      ending,
    )
    expect(added.outcome).toBe('created')
    expect((await repo.forProperty(flat))[1]).toMatchObject({
      tenants: [tenantNamed('Pekka Virtanen')],
      validTo: '2025-02-28',
      noticeGivenBy: 'tenant',
      noticeDate: '2025-01-20',
    })
    // The ending's last day is the end for the overlap.
    expect(
      await repo.createWithRent('annika', flat, pekka, 82000, now, {
        ...ending,
        lastDay: '2025-03-01',
      }),
    ).toEqual({ outcome: 'overlaps' })
  })

  test('a tenancy is removed by an owner of its flat, whatever its dates', async () => {
    const id =
      (await repo.create(
        'annika',
        flat,
        fixed('2027-01-01', '2027-12-31'),
        now,
      )) ?? ''
    expect(await repo.removeMistaken('matti', flat, id)).toBe(false)
    expect(await repo.removeMistaken('annika', other, id)).toBe(false)
    expect(await repo.get(id)).not.toBeNull()
    expect(await repo.removeMistaken('annika', flat, id)).toBe(true)
    expect(await repo.get(id)).toBeNull()
  })

  test('deleting a flat deletes its tenancies', async () => {
    await repo.create('annika', flat, aino, now)
    await env.DB.prepare('DELETE FROM properties WHERE id = ?').bind(flat).run()
    expect(await repo.forProperty(flat)).toEqual([])
  })

  test("reads tenancies' rent periods oldest first, by tenancy", async () => {
    const first = await repo.create(
      'annika',
      flat,
      fixed('2023-06-01', '2025-02-28'),
      now,
    )
    const second = await repo.create('annika', flat, aino, now)
    const rent = (
      tenancy: string | null,
      amount: number,
      from: string,
      to: string | null,
    ) =>
      env.DB.prepare(
        'INSERT INTO tenancy_rents (id, tenancy_id, amount, valid_from, valid_to) VALUES (?, ?, ?, ?, ?)',
      )
        .bind(crypto.randomUUID(), tenancy, amount, from, to)
        .run()
    await rent(second, 92000, '2026-03-01', null)
    await rent(second, 89000, '2025-03-01', '2026-02-28')
    await rent(first, 82000, '2023-06-01', null)
    expect(await repo.rentsFor([])).toEqual({})
    const rents = await repo.rentsFor([second ?? ''])
    expect(rents).toEqual({
      [second ?? '']: [
        { validFrom: '2025-03-01', validTo: '2026-02-28', value: 89000 },
        { validFrom: '2026-03-01', validTo: null, value: 92000 },
      ],
    })
  })

  test("reads tenancies' periods together, with an entry for each", async () => {
    const first =
      (await repo.create(
        'annika',
        flat,
        fixed('2023-06-01', '2025-02-28'),
        now,
      )) ?? ''
    const second = (await repo.create('annika', flat, aino, now)) ?? ''
    const missing = crypto.randomUUID()
    const ids = [first, second, missing]
    await repo.setRent({
      actorId: 'annika',
      propertyId: flat,
      tenancyId: second,
      amount: 89000,
      from: '2025-03-01',
      latestStart: null,
    })

    const periods = await repo.periodsFor(ids)

    const [rents, exceptions, occupants, fees] = await Promise.all([
      repo.rentsFor(ids),
      repo.rentExceptionsFor(ids),
      repo.occupantsFor(ids),
      repo.feesFor(ids),
    ])
    for (const id of ids) {
      expect(periods[id]).toEqual({
        rent: rents[id] ?? [],
        rentExceptions: exceptions[id] ?? [],
        occupants: occupants[id] ?? [],
        fees: fees[id] ?? [],
      })
    }
    expect(periods[second].rent).not.toHaveLength(0)
    expect(await repo.periodsOf(second)).toEqual(periods[second])
    expect(await repo.periodsFor([])).toEqual({})
  })

  test('removing a tenancy removes its rent periods', async () => {
    const id = await repo.create(
      'annika',
      flat,
      fixed('2027-01-01', '2027-12-31'),
      now,
    )
    await env.DB.prepare(
      'INSERT INTO tenancy_rents (id, tenancy_id, amount, valid_from, valid_to) VALUES (?, ?, 91000, ?, NULL)',
    )
      .bind(crypto.randomUUID(), id, '2027-01-01')
      .run()
    expect(await repo.removeMistaken('annika', flat, id ?? '')).toBe(true)
    expect(await repo.rentsFor([id ?? ''])).toEqual({})
  })
})

describe("a tenancy's tenants", () => {
  async function addTenantRow(
    tenancyId: string,
    position: number,
    firstName: string,
    lastName: string | null,
  ) {
    await env.DB.prepare(
      'INSERT INTO tenancy_tenants (id, tenancy_id, position, first_name, last_name) VALUES (?, ?, ?, ?, ?)',
    )
      .bind(crypto.randomUUID(), tenancyId, position, firstName, lastName)
      .run()
  }

  test('a tenancy is stored with its tenant, divided from the one name', async () => {
    const id = (await repo.create('annika', flat, aino, now)) ?? ''
    expect((await repo.get(id))?.tenants).toEqual([
      {
        firstName: 'Aino',
        lastName: 'Koski',
        phone: '040 123 4567',
        email: 'aino@example.com',
      },
    ])
  })

  test('several tenants are read in order, whatever the order stored', async () => {
    const id = (await repo.create('annika', flat, aino, now)) ?? ''
    await addTenantRow(id, 2, 'Sara', null)
    await addTenantRow(id, 1, 'Mikko', 'Lehtinen')
    const names = (await repo.get(id))?.tenants.map((t) => t.firstName)
    expect(names).toEqual(['Aino', 'Mikko', 'Sara'])
    expect((await repo.forProperty(flat))[0].tenants).toHaveLength(3)
    expect(
      (await repo.currentFor([flat], '2026-01-01'))[0].tenants,
    ).toHaveLength(3)
  })

  test('the tenants of two tenancies of one flat are not mixed', async () => {
    const earlier =
      (await repo.create(
        'annika',
        flat,
        fixed('2023-06-01', '2025-02-28'),
        now,
      )) ?? ''
    const later = (await repo.create('annika', flat, aino, now)) ?? ''
    await addTenantRow(earlier, 1, 'Pekka', null)
    const tenancies = await repo.forProperty(flat)
    expect(tenancies.map((t) => t.id)).toEqual([later, earlier])
    expect(tenancies[0].tenants.map((t) => t.firstName)).toEqual(['Aino'])
    expect(tenancies[1].tenants.map((t) => t.firstName)).toEqual([
      'Mikko',
      'Pekka',
    ])
  })

  test('a correction replaces the tenants', async () => {
    const id = (await repo.create('annika', flat, aino, now)) ?? ''
    await addTenantRow(id, 1, 'Mikko', 'Lehtinen')
    expect(
      await repo.update(
        'annika',
        flat,
        id,
        { ...aino, tenants: [tenantNamed('Aino Virtanen')] },
        { validTo: null, expectedValidTo: null },
        now,
      ),
    ).toBe(true)
    expect((await repo.get(id))?.tenants.map((t) => fullName(t))).toEqual([
      'Aino Virtanen',
    ])
  })

  test('a refused correction with an unchanged start changes no tenant', async () => {
    const id = (await repo.create('annika', flat, aino, now)) ?? ''
    await addTenantRow(id, 1, 'Mikko', 'Lehtinen')
    // The stored last day is not the expected one, so nothing applies.
    expect(
      await repo.update(
        'annika',
        flat,
        id,
        { ...aino, tenants: [tenantNamed('Aino Virtanen')] },
        { validTo: null, expectedValidTo: '2030-01-01' },
        now,
      ),
    ).toBe(false)
    // A member's correction is refused too.
    expect(
      await repo.update(
        'matti',
        flat,
        id,
        { ...aino, tenants: [tenantNamed('Matti Virtanen')] },
        { validTo: null, expectedValidTo: null },
        now,
      ),
    ).toBe(false)
    expect((await repo.get(id))?.tenants.map((t) => fullName(t))).toEqual([
      'Aino Koski',
      'Mikko Lehtinen',
    ])
  })

  test('a refused tenancy stores no tenant', async () => {
    await repo.create('annika', flat, aino, now)
    expect(
      await repo.create('annika', flat, fixed('2026-01-01', '2026-06-30'), now),
    ).toBeNull()
    const { results } = await env.DB.prepare(
      'SELECT 1 FROM tenancy_tenants',
    ).all()
    expect(results).toHaveLength(1)
  })
})

describe('The rent of a tenancy', () => {
  test('A change ends the previous rent period the day before', async () => {
    const id = (await repo.create('annika', flat, aino, now)) ?? ''
    const write = { actorId: 'annika', propertyId: flat, tenancyId: id }
    expect(
      await repo.setRent({
        ...write,
        amount: 89000,
        from: '2025-03-01',
        latestStart: null,
      }),
    ).toBe(true)
    expect(
      await repo.setRent({
        ...write,
        amount: 92000,
        from: '2027-03-01',
        latestStart: '2025-03-01',
      }),
    ).toBe(true)
    expect((await repo.rentsFor([id]))[id]).toEqual([
      { validFrom: '2025-03-01', validTo: '2027-02-28', value: 89000 },
      { validFrom: '2027-03-01', validTo: null, value: 92000 },
    ])
  })
})

describe("a tenancy's rent writes", () => {
  let id = ''
  const write = () => ({ actorId: 'annika', propertyId: flat, tenancyId: id })

  beforeEach(async () => {
    id = (await repo.create('annika', flat, aino, now)) ?? ''
    await repo.setRent({
      ...write(),
      amount: 89000,
      from: '2025-03-01',
      latestStart: null,
    })
  })

  test('a rent on the latest start corrects it', async () => {
    expect(
      await repo.setRent({
        ...write(),
        amount: 95000,
        from: '2025-03-01',
        latestStart: '2025-03-01',
        corrects: true,
      }),
    ).toBe(true)
    expect((await repo.rentsFor([id]))[id]).toEqual([
      { validFrom: '2025-03-01', validTo: null, value: 95000 },
    ])
  })

  test('a correction of a period that no longer starts there applies nothing', async () => {
    expect(
      await repo.setRent({
        ...write(),
        amount: 95000,
        from: '2026-03-01',
        latestStart: '2026-03-01',
        corrects: true,
      }),
    ).toBe(false)
    expect((await repo.rentsFor([id]))[id]).toEqual([
      { validFrom: '2025-03-01', validTo: null, value: 89000 },
    ])
  })

  test('a stale latest start applies nothing', async () => {
    expect(
      await repo.setRent({
        ...write(),
        amount: 92000,
        from: '2027-03-01',
        latestStart: null,
      }),
    ).toBe(false)
    expect(
      await repo.setRent({
        ...write(),
        amount: 92000,
        from: '2027-03-01',
        latestStart: '2026-03-01',
      }),
    ).toBe(false)
    expect((await repo.rentsFor([id]))[id]).toHaveLength(1)
  })

  test("another flat's tenancy or a member applies nothing", async () => {
    const change = {
      amount: 92000,
      from: '2027-03-01',
      latestStart: '2025-03-01',
    }
    expect(
      await repo.setRent({ ...write(), ...change, propertyId: other }),
    ).toBe(false)
    expect(
      await repo.setRent({ ...write(), ...change, actorId: 'matti' }),
    ).toBe(false)
    expect((await repo.rentsFor([id]))[id]).toHaveLength(1)
  })

  test('undoing reopens the previous period, never the first', async () => {
    await repo.setRent({
      ...write(),
      amount: 92000,
      from: '2027-03-01',
      latestStart: '2025-03-01',
    })
    const undo = {
      ...write(),
      latestStart: '2027-03-01',
      previousStart: '2025-03-01',
    }
    expect(await repo.undoLatestRent({ ...undo, actorId: 'matti' })).toBe(false)
    expect(await repo.undoLatestRent(undo)).toBe(true)
    expect((await repo.rentsFor([id]))[id]).toEqual([
      { validFrom: '2025-03-01', validTo: null, value: 89000 },
    ])
    expect(
      await repo.undoLatestRent({
        ...write(),
        latestStart: '2025-03-01',
        previousStart: '2023-01-01',
      }),
    ).toBe(false)
    expect((await repo.rentsFor([id]))[id]).toHaveLength(1)
  })
})

describe('The index figure an increase used', () => {
  let id = ''
  const write = () => ({ actorId: 'annika', propertyId: flat, tenancyId: id })

  beforeEach(async () => {
    id = (await repo.create('annika', flat, aino, now)) ?? ''
    await repo.setRent({
      ...write(),
      amount: 89000,
      from: '2025-03-01',
      latestStart: null,
    })
  })

  test('A raise from the suggestion stores its figure', async () => {
    expect(
      await repo.setRent({
        ...write(),
        amount: 95000,
        from: '2027-01-01',
        latestStart: '2025-03-01',
        index: { month: '2026-11-01', figure: 2409 },
      }),
    ).toBe(true)
    expect((await repo.rentsFor([id]))[id]).toEqual([
      { validFrom: '2025-03-01', validTo: '2026-12-31', value: 89000 },
      {
        validFrom: '2027-01-01',
        validTo: null,
        value: 95000,
        indexMonth: '2026-11-01',
        indexFigure: 2409,
      },
    ])
  })

  test('A correction stores no figure', async () => {
    expect(
      await repo.setRent({
        ...write(),
        amount: 90000,
        from: '2025-03-01',
        latestStart: '2025-03-01',
        corrects: true,
        index: { month: '2026-11-01', figure: 2409 },
      }),
    ).toBe(true)
    expect((await repo.rentsFor([id]))[id]).toEqual([
      { validFrom: '2025-03-01', validTo: null, value: 90000 },
    ])
  })

  test('Undoing removes the figure', async () => {
    await repo.setRent({
      ...write(),
      amount: 95000,
      from: '2027-01-01',
      latestStart: '2025-03-01',
      index: { month: '2026-11-01', figure: 2409 },
    })
    expect(
      await repo.undoLatestRent({
        ...write(),
        latestStart: '2027-01-01',
        previousStart: '2025-03-01',
      }),
    ).toBe(true)
    expect((await repo.rentsFor([id]))[id]).toEqual([
      { validFrom: '2025-03-01', validTo: null, value: 89000 },
    ])
    const rows = await env.DB.prepare(
      'SELECT index_month, index_figure FROM tenancy_rents WHERE tenancy_id = ?',
    )
      .bind(id)
      .all()
    expect(rows.results).toEqual([{ index_month: null, index_figure: null }])
  })

  test('A period filled in before the first one stores none', async () => {
    expect(
      await repo.setRent({
        ...write(),
        amount: 85000,
        from: '2025-01-01',
        latestStart: '2025-03-01',
        firstStart: '2025-03-01',
      }),
    ).toBe(true)
    expect((await repo.rentsFor([id]))[id]?.[0]).toEqual({
      validFrom: '2025-01-01',
      validTo: '2025-02-28',
      value: 85000,
    })
  })
})

describe('A one-off rent for a month', () => {
  let id = ''
  const write = () => ({ actorId: 'annika', propertyId: flat, tenancyId: id })
  const set = (month: string, amount: number, note: string | null = null) =>
    repo.setRentException({ ...write(), month, amount, note })
  const exceptions = async () => (await repo.rentExceptionsFor([id]))[id] ?? []

  beforeEach(async () => {
    id = (await repo.create('annika', flat, aino, now)) ?? ''
    await repo.setRent({
      ...write(),
      amount: 89000,
      from: '2025-03-01',
      latestStart: null,
    })
  })

  test('reads by a list of tenancies, oldest first, leaving others empty', async () => {
    const second = (await repo.create('annika', other, aino, now)) ?? ''
    expect(await set('2026-05', 40000, 'Remontti')).toBe(true)
    expect(await set('2025-04', 0)).toBe(true)
    expect(await repo.rentExceptionsFor([id, second])).toEqual({
      [id]: [
        { id: anId, month: '2025-04', amount: 0, note: null },
        {
          id: anId,
          month: '2026-05',
          amount: 40000,
          note: 'Remontti',
        },
      ],
    })
    expect(await repo.rentExceptionsFor([])).toEqual({})
    expect((await repo.periodsOf(id)).rentExceptions).toHaveLength(2)
  })

  test('setting again replaces the amount and the note', async () => {
    await set('2026-05', 40000, 'Remontti')
    expect(await set('2026-05', 50000)).toBe(true)
    expect(await exceptions()).toEqual([
      { id: anId, month: '2026-05', amount: 50000, note: null },
    ])
  })

  test('a member, a month without a rent and another flat write nothing', async () => {
    expect(
      await repo.setRentException({
        ...write(),
        actorId: 'matti',
        month: '2026-05',
        amount: 40000,
        note: null,
      }),
    ).toBe(false)
    // Before the tenancy's first rent period.
    expect(await set('2025-01', 40000)).toBe(false)
    expect(
      await repo.setRentException({
        ...write(),
        propertyId: other,
        month: '2026-05',
        amount: 40000,
        note: null,
      }),
    ).toBe(false)
    expect(await exceptions()).toEqual([])
  })

  test('a refused replacement keeps the existing one-off rent', async () => {
    await set('2026-05', 40000)
    expect(
      await repo.setRentException({
        ...write(),
        actorId: 'matti',
        month: '2026-05',
        amount: 1,
        note: null,
      }),
    ).toBe(false)
    expect((await exceptions())[0]?.amount).toBe(40000)
  })

  test('removing deletes by id, for an owner and the flat only', async () => {
    await set('2026-05', 40000)
    const [row] = await exceptions()
    const remove = { ...write(), id: row.id }
    expect(
      await repo.removeRentException({ ...remove, actorId: 'matti' }),
    ).toBe(false)
    expect(
      await repo.removeRentException({ ...remove, propertyId: other }),
    ).toBe(false)
    expect(await repo.removeRentException(remove)).toBe(true)
    expect(await repo.removeRentException(remove)).toBe(false)
    expect(await exceptions()).toEqual([])
  })

  test('removing a tenancy that has not started removes its one-off rents', async () => {
    const future =
      (await repo.create(
        'annika',
        other,
        fixed('2027-01-01', '2027-12-31'),
        now,
      )) ?? ''
    await repo.setRent({
      actorId: 'annika',
      propertyId: other,
      tenancyId: future,
      amount: 70000,
      from: '2027-01-01',
      latestStart: null,
    })
    expect(
      await repo.setRentException({
        actorId: 'annika',
        propertyId: other,
        tenancyId: future,
        month: '2027-03',
        amount: 0,
        note: null,
      }),
    ).toBe(true)
    expect(await repo.removeMistaken('annika', other, future)).toBe(true)
    expect(await repo.rentExceptionsFor([future])).toEqual({})
  })
})
