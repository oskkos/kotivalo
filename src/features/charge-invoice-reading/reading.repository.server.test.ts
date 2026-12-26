import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { atomicBatch, createDb } from '#/server/platform/db.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { readingRepository } from './reading.repository.server'
import { type StoredReading } from './stored-reading'

const db = createDb(env.DB)
const repository = readingRepository(db)
const now = new Date(Date.UTC(2026, 11, 25, 12, 0, 0))

const reading: StoredReading = {
  version: 1,
  kind: 'charge_invoice',
  category: 'charges',
  company: 'Asunto Oy Esimerkki',
  unit: 'A 6',
  periods: [
    {
      start: '2027-01-01',
      end: '2027-12-31',
      total: 32000,
      lines: [
        {
          type: 'maintenance',
          name: 'Hoitovastike',
          amount: 22800,
          unitPrice: null,
          quantity: null,
          basis: null,
        },
        {
          type: 'financing',
          name: 'Pääomavastike',
          amount: 9200,
          unitPrice: null,
          quantity: null,
          basis: null,
        },
      ],
    },
  ],
  treatment: null,
  summary: null,
  dates: null,
}

async function exec(sql: string, ...values: (string | number | null)[]) {
  await env.DB.prepare(sql)
    .bind(...values)
    .run()
}

async function rows(table: string) {
  const { results } = await env.DB.prepare(`SELECT * FROM ${table}`).all()
  return results
}

async function addFlat(id: string) {
  await exec(
    `INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at)
     VALUES (?, 'Kuusikuja 3 B 12', '33100', 'Tampere', 2, 485, 0, 0)`,
    id,
  )
}

async function addDocument(id: string, propertyId: string, kind: string) {
  await exec(
    `INSERT INTO property_documents (id, property_id, kind, name, date, key, content_type, size, filename, uploaded_by, created_at, updated_at)
     VALUES (?, ?, ?, 'Vastike', '2026-12-01', ?, 'application/pdf', 9, 'vastike.pdf', 'annika', 0, 0)`,
    id,
    propertyId,
    kind,
    `attachments/${id}`,
  )
}

async function addAccess(propertyId: string, userId: string, role: string) {
  await exec(
    'INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, ?, ?, 0)',
    propertyId,
    userId,
    role,
  )
}

beforeEach(async () => {
  await emptyTables(
    'charge_invoice_names',
    'charge_invoice_readings',
    'property_documents',
    'financing_charges',
    'usage_charges',
    'property_access',
    'properties',
    'user',
  )
  await addTestUser('annika')
  await addTestUser('jussi')
  await grantPlus('annika')
  await addFlat('kuusikuja')
  await addFlat('koivupolku')
  await addAccess('kuusikuja', 'annika', 'owner')
  await addAccess('kuusikuja', 'jussi', 'member')
  await addAccess('koivupolku', 'annika', 'owner')
  await addDocument('notice', 'kuusikuja', 'housing_company')
})

describe('readingRepository', () => {
  test('a stored reading is found as it was stored', async () => {
    expect(
      await repository.store('notice', 'kuusikuja', reading, 2, 4, 'ocr', now),
    ).toBe(true)
    expect(await repository.find('notice')).toEqual({
      reading,
      stored: JSON.stringify(reading),
      pages: 2,
      pagesAsked: 4,
      model: 'ocr',
      readAt: now,
      reviewedAt: null,
      updatedAt: now,
    })
  })

  test('a document that was not read has no reading', async () => {
    expect(await repository.find('notice')).toBeUndefined()
  })

  test('the first write wins', async () => {
    await repository.store('notice', 'kuusikuja', reading, 2, 4, 'ocr', now)
    const second: StoredReading = { ...reading, company: 'Toinen' }
    expect(
      await repository.store('notice', 'kuusikuja', second, 3, 4, 'ocr', now),
    ).toBe(false)
    expect((await repository.find('notice'))?.reading.company).toBe(
      'Asunto Oy Esimerkki',
    )
  })

  test('a document of another kind stores nothing', async () => {
    await addDocument('lease', 'kuusikuja', 'lease')
    expect(
      await repository.store('lease', 'kuusikuja', reading, 1, 4, 'ocr', now),
    ).toBe(false)
    expect(await rows('charge_invoice_readings')).toEqual([])
  })

  test('a document of another flat stores nothing', async () => {
    expect(
      await repository.store('notice', 'koivupolku', reading, 1, 4, 'ocr', now),
    ).toBe(false)
    expect(await rows('charge_invoice_readings')).toEqual([])
  })

  test('a stored value that does not parse reads as nothing found', async () => {
    await exec(
      `INSERT INTO charge_invoice_readings (document_id, reading, pages, model, read_at, updated_at)
       VALUES ('notice', '{"version":9}', 1, 'ocr', 0, 0)`,
    )
    expect(await repository.find('notice')).toMatchObject({
      reading: { kind: 'other', periods: [] },
    })
  })

  test('corrections replace the reading and mark it reviewed', async () => {
    await repository.store('notice', 'kuusikuja', reading, 2, 4, 'ocr', now)
    const text = (await repository.find('notice'))?.stored ?? ''
    const later = new Date(now.getTime() + 60_000)
    const corrected: StoredReading = {
      ...reading,
      periods: [{ ...reading.periods[0], start: '2027-02-01' }],
    }
    expect(
      await repository.saveCorrections(
        'annika',
        'notice',
        text,
        corrected,
        later,
      ),
    ).toBe(true)
    expect(await repository.find('notice')).toMatchObject({
      reading: corrected,
      reviewedAt: later,
    })
  })

  test('corrections of a reading that has changed since apply to nothing', async () => {
    await repository.store('notice', 'kuusikuja', reading, 2, 4, 'ocr', now)
    expect(
      await repository.saveCorrections('annika', 'notice', '{}', reading, now),
    ).toBe(false)
  })

  test("a member without recording rights can't save corrections", async () => {
    await repository.store('notice', 'kuusikuja', reading, 2, 4, 'ocr', now)
    const text = (await repository.find('notice'))?.stored ?? ''
    expect(
      await repository.saveCorrections('jussi', 'notice', text, reading, now),
    ).toBe(false)
    expect((await repository.find('notice'))?.reviewedAt).toBeNull()
  })

  test('corrections of a document without a reading apply to nothing', async () => {
    expect(
      await repository.saveCorrections('annika', 'notice', '', reading, now),
    ).toBe(false)
  })

  test('deleting the document deletes its reading', async () => {
    await repository.store('notice', 'kuusikuja', reading, 2, 4, 'ocr', now)
    await exec(`DELETE FROM property_documents WHERE id = 'notice'`)
    expect(await rows('charge_invoice_readings')).toEqual([])
  })

  describe('remembered names', () => {
    beforeEach(async () => {
      await exec(
        `INSERT INTO financing_charges (id, property_id, name) VALUES ('putki', 'kuusikuja', 'Putkiremontti')`,
      )
      await exec(
        `INSERT INTO financing_charges (id, property_id, name) VALUES ('katto', 'kuusikuja', 'Katto')`,
      )
      await exec(
        `INSERT INTO financing_charges (id, property_id, name) VALUES ('muu', 'koivupolku', 'Muu')`,
      )
      await exec(
        `INSERT INTO usage_charges (id, property_id, kind, basis) VALUES ('vesi', 'kuusikuja', 'water', 'fixed')`,
      )
    })

    async function remember(
      name: string,
      target: Parameters<typeof repository.rememberName>[2],
      propertyId = 'kuusikuja',
    ) {
      const statement = repository.rememberName(propertyId, name, target)
      const outcome = await atomicBatch(db, [statement])
      return outcome.applied(statement)
    }

    test('a name is remembered for a financing and a usage charge', async () => {
      expect(
        await remember('putkiremontti', { financingChargeId: 'putki' }),
      ).toBe(true)
      expect(await remember('vesi', { usageChargeId: 'vesi' })).toBe(true)
      expect(await repository.names.forProperty('kuusikuja')).toEqual(
        expect.arrayContaining([
          {
            name: 'putkiremontti',
            financingChargeId: 'putki',
            usageChargeId: null,
          },
          { name: 'vesi', financingChargeId: null, usageChargeId: 'vesi' },
        ]),
      )
    })

    test('a remembered name is pointed at the new charge', async () => {
      await remember('putkiremontti', { financingChargeId: 'putki' })
      await remember('putkiremontti', { financingChargeId: 'katto' })
      expect(await repository.names.forProperty('kuusikuja')).toEqual([
        {
          name: 'putkiremontti',
          financingChargeId: 'katto',
          usageChargeId: null,
        },
      ])
    })

    test("another flat's charge is not remembered", async () => {
      expect(await remember('muu', { financingChargeId: 'muu' })).toBe(false)
      expect(await rows('charge_invoice_names')).toEqual([])
    })

    test('names are listed per flat', async () => {
      await remember('muu', { financingChargeId: 'muu' }, 'koivupolku')
      expect(await repository.names.forProperty('kuusikuja')).toEqual([])
    })

    test('deleting the charge deletes the name', async () => {
      await remember('putkiremontti', { financingChargeId: 'putki' })
      await remember('vesi', { usageChargeId: 'vesi' })
      await exec(`DELETE FROM financing_charges WHERE id = 'putki'`)
      await exec(`DELETE FROM usage_charges WHERE id = 'vesi'`)
      expect(await rows('charge_invoice_names')).toEqual([])
    })

    test('the table refuses a name with both charges or neither', async () => {
      await expect(
        exec(
          `INSERT INTO charge_invoice_names (id, property_id, name, financing_charge_id, usage_charge_id)
           VALUES ('both', 'kuusikuja', 'a', 'putki', 'vesi')`,
        ),
      ).rejects.toThrow()
      await expect(
        exec(
          `INSERT INTO charge_invoice_names (id, property_id, name) VALUES ('none', 'kuusikuja', 'b')`,
        ),
      ).rejects.toThrow()
    })
  })
})
