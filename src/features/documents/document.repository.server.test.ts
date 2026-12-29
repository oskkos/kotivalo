import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import migration from '../../../migrations/0035_happy_sprite.sql?raw'
import { createDb } from '#/server/platform/db.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import {
  documentRepository,
  type DocumentFields,
  type DocumentFile,
} from './document.repository.server'

const db = createDb(env.DB)
const repository = documentRepository(db)
const now = new Date(Date.UTC(2026, 10, 25, 12, 0, 0))

const statement: DocumentFields = {
  kind: 'housing_company',
  category: 'financial_statement',
  name: 'Tilinpäätös 2025',
  date: '2026-04-28',
  tenancyId: null,
}

let n = 0
function file(size = 1000): DocumentFile {
  n += 1
  return {
    key: `attachments/${String(n)}`,
    contentType: 'application/pdf',
    size,
    filename: 'tilinpaatos_2025.pdf',
  }
}

async function exec(sql: string, ...values: (string | number | null)[]) {
  await env.DB.prepare(sql)
    .bind(...values)
    .run()
}

async function addFlat(id: string) {
  await exec(
    `INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at)
     VALUES (?, 'Kuusikuja 3 B 12', '33100', 'Tampere', 2, 485, 0, 0)`,
    id,
  )
}

async function addTenancy(id: string, propertyId: string) {
  await exec(
    `INSERT INTO tenancies (id, property_id, contract_type, contract_made, valid_from, due_day, created_by, created_at, updated_at)
     VALUES (?, ?, 'open_ended', '2025-02-01', '2025-03-01', 5, 'annika', 0, 0)`,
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

async function setAccess(propertyId: string, userId: string, role: string) {
  await exec(
    'INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, ?, ?, 0)',
    propertyId,
    userId,
    role,
  )
}

async function documentRows() {
  const { results } = await env.DB.prepare(
    'SELECT id, kind, name, tenancy_id FROM property_documents',
  ).all()
  return results
}

beforeEach(async () => {
  await emptyTables(
    'property_documents',
    'tenancy_rents',
    'tenancy_tenants',
    'tenancies',
    'property_access',
    'properties',
    'user',
  )
  await addTestUser('annika')
  await addTestUser('jussi')
  // Several flats of one owner: Plus lifts the free tier's limit.
  await grantPlus('annika')
  await addFlat('kuusikuja')
  await addFlat('koivupolku')
  await setAccess('kuusikuja', 'annika', 'owner')
  await setAccess('kuusikuja', 'jussi', 'member')
  await setAccess('koivupolku', 'annika', 'owner')
  await addTenancy('aino', 'kuusikuja')
  await addTenancy('other-flat', 'koivupolku')
})

describe('documentRepository', () => {
  test('an owner adds a document', async () => {
    const id = await repository.add(
      'annika',
      'kuusikuja',
      statement,
      file(3400),
      now,
    )
    expect(id).not.toBeNull()
    expect(await repository.findDetails(id ?? '')).toMatchObject({
      kind: 'housing_company',
      category: 'financial_statement',
      name: 'Tilinpäätös 2025',
      date: '2026-04-28',
      size: 3400,
      tenancyId: null,
      uploadedBy: { id: 'annika', name: '' },
    })
  })

  test("a member's add misses", async () => {
    expect(
      await repository.add('jussi', 'kuusikuja', statement, file(), now),
    ).toBeNull()
    expect(await documentRows()).toEqual([])
  })

  test('an add by someone without access misses', async () => {
    expect(
      await repository.add('jussi', 'koivupolku', statement, file(), now),
    ).toBeNull()
  })

  test('a lease keeps the flat’s tenancy', async () => {
    const id = await repository.add(
      'annika',
      'kuusikuja',
      { ...statement, kind: 'lease', tenancyId: 'aino' },
      file(),
      now,
    )
    expect(await repository.findDetails(id ?? '')).toMatchObject({
      tenancyId: 'aino',
      tenants: [
        expect.objectContaining({ firstName: 'Aino', lastName: 'Koski' }),
      ],
    })
  })

  test('a tenancy of another flat misses', async () => {
    expect(
      await repository.add(
        'annika',
        'kuusikuja',
        { ...statement, kind: 'lease', tenancyId: 'other-flat' },
        file(),
        now,
      ),
    ).toBeNull()
    expect(await documentRows()).toEqual([])
  })

  test('another kind drops the tenancy', async () => {
    const id = await repository.add(
      'annika',
      'kuusikuja',
      { ...statement, tenancyId: 'aino' },
      file(),
      now,
    )
    expect((await repository.findDetails(id ?? ''))?.tenancyId).toBeNull()
  })

  test('a file that does not fit the quota misses', async () => {
    // Annika has Plus: 5 GB, of which 1 000 bytes are left.
    await exec(
      `INSERT INTO property_documents (id, property_id, kind, name, date, key, content_type, size, filename, uploaded_by, created_at, updated_at)
       VALUES ('big', 'kuusikuja', 'other', 'Iso', '2026-01-01', 'attachments/big', 'application/pdf', 5368708120, 'i.pdf', 'annika', 0, 0)`,
    )
    expect(
      await repository.add('annika', 'kuusikuja', statement, file(2000), now),
    ).toBeNull()
    expect(await documentRows()).toHaveLength(1)
  })

  test('update changes the kind, name, date and tenancy', async () => {
    const id =
      (await repository.add('annika', 'kuusikuja', statement, file(), now)) ??
      ''
    expect(
      await repository.update(
        'annika',
        id,
        {
          kind: 'lease',
          category: null,
          name: 'Sopimus',
          date: '2025-03-01',
          tenancyId: 'aino',
        },
        now,
      ),
    ).toBe(true)
    expect(await repository.findDetails(id)).toMatchObject({
      kind: 'lease',
      name: 'Sopimus',
      date: '2025-03-01',
      tenancyId: 'aino',
    })
  })

  test('update clears the tenancy when the kind changes', async () => {
    const id =
      (await repository.add(
        'annika',
        'kuusikuja',
        { ...statement, kind: 'lease', tenancyId: 'aino' },
        file(),
        now,
      )) ?? ''
    await repository.update(
      'annika',
      id,
      { ...statement, kind: 'other', tenancyId: 'aino' },
      now,
    )
    expect((await repository.findDetails(id))?.tenancyId).toBeNull()
  })

  test("a member's update, and an update of another flat's tenancy, miss", async () => {
    const id =
      (await repository.add('annika', 'kuusikuja', statement, file(), now)) ??
      ''
    expect(
      await repository.update('jussi', id, { ...statement, name: 'Uusi' }, now),
    ).toBe(false)
    expect(
      await repository.update(
        'annika',
        id,
        { ...statement, kind: 'lease', tenancyId: 'other-flat' },
        now,
      ),
    ).toBe(false)
    expect(await repository.findDetails(id)).toMatchObject({
      name: 'Tilinpäätös 2025',
    })
    expect(await repository.update('annika', 'missing', statement, now)).toBe(
      false,
    )
  })

  test('remove returns the key of the file', async () => {
    const stored = file()
    const id =
      (await repository.add('annika', 'kuusikuja', statement, stored, now)) ??
      ''
    expect(await repository.remove('jussi', id)).toBeNull()
    expect(await documentRows()).toHaveLength(1)
    expect(await repository.remove('annika', id)).toBe(stored.key)
    expect(await documentRows()).toEqual([])
    expect(await repository.remove('annika', id)).toBeNull()
  })

  describe("A lease's tenancy", () => {
    test('A lease stays when its tenancy is removed', async () => {
      const id =
        (await repository.add(
          'annika',
          'kuusikuja',
          { ...statement, kind: 'lease', tenancyId: 'aino' },
          file(),
          now,
        )) ?? ''
      await exec("DELETE FROM tenancies WHERE id = 'aino'")
      expect(await repository.findDetails(id)).toMatchObject({
        kind: 'lease',
        tenancyId: null,
        tenants: null,
      })
    })
  })

  test('lists the flat’s documents newest first, with the latest and a count', async () => {
    const add = async (name: string, date: DocumentFields['date']) =>
      repository.add(
        'annika',
        'kuusikuja',
        { ...statement, name, date },
        file(),
        now,
      )
    await add('Vanha', '2025-04-28')
    await add('Uusin', '2026-05-01')
    await add('Keskimmäinen', '2026-01-15')
    await add('Neljäs', '2024-01-01')
    await repository.add('annika', 'koivupolku', statement, file(), now)

    const names = (await repository.listForProperty('kuusikuja')).map(
      (row) => row.name,
    )
    expect(names).toEqual(['Uusin', 'Keskimmäinen', 'Vanha', 'Neljäs'])
    expect(
      (await repository.latestForProperty('kuusikuja', 3)).map(
        (row) => row.name,
      ),
    ).toEqual(['Uusin', 'Keskimmäinen', 'Vanha'])
    expect(await repository.countForProperty('kuusikuja')).toBe(4)
  })

  test('findForAccess gives where the file is', async () => {
    const stored = file()
    const id =
      (await repository.add('annika', 'kuusikuja', statement, stored, now)) ??
      ''
    expect(await repository.findForAccess(id)).toEqual({
      id,
      propertyId: 'kuusikuja',
      key: stored.key,
      contentType: 'application/pdf',
      filename: 'tilinpaatos_2025.pdf',
    })
    expect(await repository.findForAccess('missing')).toBeNull()
  })

  test('forProperties gives the asked flats documents with their tenancy and file', async () => {
    await addFlat('third')
    await setAccess('third', 'annika', 'owner')
    const stored = file()
    await repository.add(
      'annika',
      'kuusikuja',
      { ...statement, date: '2026-04-28' },
      stored,
      now,
    )
    await repository.add(
      'annika',
      'kuusikuja',
      {
        kind: 'lease',
        category: null,
        name: 'Vuokrasopimus',
        date: '2025-03-01',
        tenancyId: 'aino',
      },
      file(),
      now,
    )
    await repository.add('annika', 'koivupolku', statement, file(), now)
    await repository.add('annika', 'third', statement, file(), now)
    const rows = await repository.forProperties(['kuusikuja', 'koivupolku'])
    expect(rows.map((r) => [r.propertyId, r.date, r.tenancyId])).toEqual([
      ['kuusikuja', '2025-03-01', 'aino'],
      ['koivupolku', '2026-04-28', null],
      ['kuusikuja', '2026-04-28', null],
    ])
    expect(rows[2]).toMatchObject({
      filename: 'tilinpaatos_2025.pdf',
      contentType: 'application/pdf',
      size: 1000,
    })
    expect(await repository.forProperties([])).toEqual([])
  })
})

describe("A deleted account's name in the document reads", () => {
  test('the uploader of a document is null once the account is deleted', async () => {
    const id = await repository.add(
      'annika',
      'kuusikuja',
      statement,
      file(3400),
      now,
    )
    await env.DB.prepare(
      "UPDATE user SET name = 'Annika', deleted_at = ? WHERE id = 'annika'",
    )
      .bind(now.getTime())
      .run()

    expect((await repository.findDetails(id ?? ''))?.uploadedBy).toEqual({
      id: 'annika',
      name: null,
    })
  })
})

describe("A housing company paper's category", () => {
  beforeEach(async () => {
    await emptyTables(
      'property_documents',
      'tenancies',
      'property_access',
      'properties',
      'user',
    )
    await addTestUser('annika')
    await addFlat('kuusikuja')
    await setAccess('kuusikuja', 'annika', 'owner')
  })

  /** The migration's own statements that rewrite the old kinds. */
  const rewriting = migration
    .split('--> statement-breakpoint')
    .filter((statement) => /^\s*(--.*\n\s*)*UPDATE/.test(statement))

  async function storeOld(id: string, kind: string) {
    await exec(
      `INSERT INTO property_documents (id, property_id, kind, name, date, key, content_type, size, filename, uploaded_by, created_at, updated_at)
       VALUES (?, 'kuusikuja', ?, 'Paperi', '2025-05-15', ?, 'application/pdf', 10, 'p.pdf', 'annika', 0, 0)`,
      id,
      kind,
      `attachments/${id}`,
    )
  }

  test('A lease has no category', async () => {
    const id = await repository.add(
      'annika',
      'kuusikuja',
      { ...statement, kind: 'lease', category: 'minutes' },
      file(),
      now,
    )
    expect((await repository.findDetails(id ?? ''))?.category).toBeNull()
  })

  test('A housing company paper keeps its category', async () => {
    const id = await repository.add(
      'annika',
      'kuusikuja',
      statement,
      file(),
      now,
    )
    expect((await repository.findDetails(id ?? ''))?.category).toBe(
      'financial_statement',
    )
  })

  test('Changing a housing company paper to another kind removes its category', async () => {
    const id =
      (await repository.add('annika', 'kuusikuja', statement, file(), now)) ??
      ''
    expect(
      await repository.update(
        'annika',
        id,
        { ...statement, kind: 'other', category: 'financial_statement' },
        now,
      ),
    ).toBe(true)
    const details = await repository.findDetails(id)
    expect(details?.kind).toBe('other')
    expect(details?.category).toBeNull()
  })

  test('An old kind is a housing company paper', async () => {
    await storeOld('notice', 'charge_notice')
    await storeOld('statement', 'financial_statement')
    await storeOld('minutes', 'minutes')
    await storeOld('lease', 'lease')
    await storeOld('other', 'other')
    expect(rewriting).toHaveLength(2)
    for (const statement of rewriting) {
      await env.DB.prepare(statement).run()
    }
    const found = async (id: string) => {
      const details = await repository.findDetails(id)
      return [details?.kind, details?.category]
    }
    expect(await found('notice')).toEqual(['housing_company', 'charges'])
    expect(await found('statement')).toEqual([
      'housing_company',
      'financial_statement',
    ])
    expect(await found('minutes')).toEqual(['housing_company', 'minutes'])
    expect(await found('lease')).toEqual(['lease', null])
    expect(await found('other')).toEqual(['other', null])
  })

  test('Running the migration again changes nothing more', async () => {
    await storeOld('notice', 'charge_notice')
    // Run once more after the deploy (the migration's comment).
    for (let run = 0; run < 2; run += 1) {
      for (const statement of rewriting) {
        await env.DB.prepare(statement).run()
      }
    }
    expect((await repository.findDetails('notice'))?.category).toBe('charges')
  })
})
