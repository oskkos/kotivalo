import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { createDb } from '#/server/platform/db.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { changeRepository } from './change.repository.server'
import { tenantNamed } from '#/test/tenants'

const db = createDb(env.DB)
const repository = changeRepository(db)
const at = (minutes: number) => new Date(Date.UTC(2027, 0, 15, 12, minutes))

async function exec(sql: string, ...values: (string | number | null)[]) {
  await env.DB.prepare(sql)
    .bind(...values)
    .run()
}

async function addFlat(id: string, ownerId: string) {
  await exec(
    `INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at)
     VALUES (?, 'Kuusikuja 3 B 12', '33100', 'Tampere', 2, 485, 0, 0)`,
    id,
  )
  await exec(
    `INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, ?, 'owner', 0)`,
    id,
    ownerId,
  )
}

async function addEntry(id: string, propertyId: string) {
  await exec(
    `INSERT INTO transactions (id, property_id, type, category, amount, date, created_by, created_at, updated_at)
     VALUES (?, ?, 'expense', 'repairs', 12050, '2027-01-15', 'anna', 0, 0)`,
    id,
    propertyId,
  )
}

async function addTenancy(id: string, propertyId: string) {
  await exec(
    `INSERT INTO tenancies (id, property_id, contract_type, contract_made, valid_from, due_day, created_by, created_at, updated_at)
     VALUES (?, ?, 'indefinite', '2026-12-01', '2027-01-01', 5, 'anna', 0, 0)`,
    id,
    propertyId,
  )
  await exec(
    `INSERT INTO tenancy_tenants (id, tenancy_id, position, first_name, last_name)
     VALUES (?, ?, 0, 'Aino', 'Koski')`,
    `tt-${id}`,
    id,
  )
}

beforeEach(async () => {
  await emptyTables(
    'property_changes',
    'rent_payments',
    'deposit_returns',
    'transactions',
    'tenancy_tenants',
    'tenancies',
    'property_access',
    'properties',
    'plus_subscriptions',
    'user',
  )
  await addTestUser('anna')
  await addTestUser('bertta')
  await grantPlus('anna')
  await addFlat('flat', 'anna')
})

function change(kind: string, subjectId: string | null, minutes = 0) {
  return {
    propertyId: 'flat',
    actorId: 'anna',
    kind,
    subjectId,
    at: at(minutes),
  }
}

describe("Recording a flat's changes", () => {
  test('A change on a covered flat is recorded', async () => {
    expect(await repository.covered('flat')).toBe(true)
    expect(await repository.record(change('transaction.created', 'e1'))).toBe(
      true,
    )

    const rows = await repository.latest('flat', { limit: 10 })
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      kind: 'transaction.created',
      subjectId: 'e1',
      actorId: 'anna',
      createdAt: at(0),
    })
  })

  test("A change on a flat Plus doesn't cover is not recorded", async () => {
    await addFlat('plain', 'bertta')

    expect(await repository.covered('plain')).toBe(false)
    expect(
      await repository.record({
        ...change('transaction.created', 'e1'),
        propertyId: 'plain',
        actorId: 'bertta',
      }),
    ).toBe(false)
    expect(await repository.latest('plain', { limit: 10 })).toEqual([])
  })
})

describe('How a change reads', () => {
  test('reads the subject from the current data, and a deleted one as nothing', async () => {
    await addEntry('e1', 'flat')
    await addTenancy('t1', 'flat')
    await repository.record(change('transaction.created', 'e1', 1))
    await repository.record(change('transaction.deleted', 'gone', 2))
    await repository.record(change('tenancy.created', 't1', 3))
    await repository.record(change('ownership.changed', null, 4))

    const rows = await repository.latest('flat', { limit: 10 })

    expect(rows.map((row) => row.kind)).toEqual([
      'ownership.changed',
      'tenancy.created',
      'transaction.deleted',
      'transaction.created',
    ])
    expect(rows[0]).toMatchObject({ entry: null, tenancy: null })
    expect(rows[1]?.tenancy).toEqual({
      tenants: [tenantNamed('Aino Koski')],
      depositReturned: false,
    })
    expect(rows[2]?.entry).toBeNull()
    expect(rows[3]?.entry).toEqual({
      type: 'expense',
      category: 'repairs',
      amount: 12050,
    })
  })

  test("reads whether a tenancy's deposit return exists now", async () => {
    await addTenancy('t1', 'flat')
    await repository.record(change('deposit.return_recorded', 't1', 1))
    await exec(
      `INSERT INTO deposit_returns (id, tenancy_id, returned_on, rent_kept, damage_kept, created_by, created_at, updated_at)
       VALUES ('r1', 't1', '2027-02-01', 0, 0, 'anna', 0, 0)`,
    )

    const [recorded] = await repository.latest('flat', { limit: 10 })
    expect(recorded.tenancy).toEqual({
      tenants: [tenantNamed('Aino Koski')],
      depositReturned: true,
    })

    await exec(`DELETE FROM deposit_returns WHERE id = 'r1'`)
    const [afterDelete] = await repository.latest('flat', { limit: 10 })
    expect(afterDelete.tenancy).toEqual({
      tenants: [tenantNamed('Aino Koski')],
      depositReturned: false,
    })
  })

  test('A change of a tenancy with two tenants', async () => {
    await addTenancy('t1', 'flat')
    await exec(
      `INSERT INTO tenancy_tenants (id, tenancy_id, position, first_name, last_name) VALUES ('b', 't1', 1, 'Mikko', 'Lehtinen')`,
    )
    await repository.record(change('tenancy.updated', 't1', 2))
    await repository.record(change('tenancy.created', 't1', 1))
    // A page of one row: two joined rows would have filled it with one change.
    const page = await repository.latest('flat', { limit: 1 })
    expect(page).toHaveLength(1)
    expect(page[0].tenancy?.tenants.map((t) => t.firstName)).toEqual([
      'Aino',
      'Mikko',
    ])
    const all = await repository.latest('flat', { limit: 10 })
    expect(all.map((row) => row.kind)).toEqual([
      'tenancy.updated',
      'tenancy.created',
    ])
  })

  test("a subject of another flat is not this flat's", async () => {
    await addFlat('other', 'anna')
    await addEntry('e1', 'other')
    await repository.record(change('transaction.created', 'e1'))

    const [row] = await repository.latest('flat', { limit: 10 })

    expect(row.entry).toBeNull()
  })

  test('finds a rent payment through its tenancy, in this flat only', async () => {
    await addTenancy('t1', 'flat')
    await addFlat('other', 'anna')
    await exec(
      `INSERT INTO tenancies (id, property_id, contract_type, contract_made, valid_from, due_day, created_by, created_at, updated_at)
       VALUES ('t2', 'other', 'indefinite', '2026-12-01', '2027-01-01', 5, 'anna', 0, 0)`,
    )
    for (const [id, tenancyId] of [
      ['p1', 't1'],
      ['p2', 't2'],
    ] as const) {
      await exec(
        `INSERT INTO rent_payments (id, tenancy_id, month, amount, paid_on, created_by, created_at)
         VALUES (?, ?, '2027-01', 89000, '2027-01-05', 'anna', 0)`,
        id,
        tenancyId,
      )
    }
    await repository.record(change('rent_payment.recorded', 'p1', 1))
    await repository.record(change('rent_payment.recorded', 'p2', 2))

    const rows = await repository.latest('flat', { limit: 10 })

    expect(rows[0]?.payment).toBeNull()
    expect(rows[1]?.payment).toEqual({
      tenancyId: 't1',
      month: '2027-01',
      amount: 89000,
    })
  })

  test("a deleted account's name is null", async () => {
    await repository.record(change('property.updated', null))
    await exec(
      'UPDATE user SET name = ?, deleted_at = 1 WHERE id = ?',
      '',
      'anna',
    )

    const [row] = await repository.latest('flat', { limit: 10 })

    expect(row).toMatchObject({ actorId: 'anna', actorName: null })
  })

  test('pages newest first with a cursor, also for rows of the same moment', async () => {
    for (const [kind, minutes] of [
      ['a.one', 1],
      ['a.two', 2],
      ['a.three', 2],
      ['a.four', 3],
    ] as const) {
      await repository.record(change(kind, null, minutes))
    }

    const first = await repository.latest('flat', { limit: 2 })
    const last = first.at(-1)
    if (!last) {
      throw new Error('no rows')
    }
    const second = await repository.latest('flat', {
      limit: 2,
      before: { createdAt: last.createdAt, id: last.id },
    })

    expect(first[0]?.kind).toBe('a.four')
    expect([...first, ...second].map((row) => row.kind).sort()).toEqual([
      'a.four',
      'a.one',
      'a.three',
      'a.two',
    ])
    expect(new Set([...first, ...second].map((row) => row.id)).size).toBe(4)
  })
})

describe('What the data export contains', () => {
  test("lists only the user's own changes with the flat's address", async () => {
    await repository.record(change('transaction.created', null, 1))
    await exec(
      `INSERT INTO property_access (property_id, user_id, role, created_at) VALUES ('flat', 'bertta', 'member', 0)`,
    )
    await repository.record({
      ...change('document.added', null, 2),
      actorId: 'bertta',
    })

    expect(await repository.forExport('bertta')).toEqual([
      {
        createdAt: at(2),
        kind: 'document.added',
        streetAddress: 'Kuusikuja 3 B 12',
      },
    ])
  })
})

describe('The change history is kept 90 days', () => {
  test('the latest changes leave out those made before the given time', async () => {
    await repository.record(change('transaction.created', null, 1))
    await repository.record(change('transaction.deleted', null, 5))

    const rows = await repository.latest('flat', { limit: 10, since: at(3) })

    expect(rows.map((row) => row.kind)).toEqual(['transaction.deleted'])
  })

  test("A deleted flat's changes go with it", async () => {
    await repository.record(change('transaction.created', null))

    await exec('DELETE FROM properties WHERE id = ?', 'flat')

    const { results } = await env.DB.prepare(
      'SELECT id FROM property_changes',
    ).all()
    expect(results).toEqual([])
  })
})
