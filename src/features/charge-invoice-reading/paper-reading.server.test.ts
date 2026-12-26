import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { planRepository } from '#/features/plus/plan.repository.server'
import { readingChoiceRepository } from '#/features/receipt-reading/reading-choice.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { MAX_READING_BYTES } from '#/lib/receipt-reading'
import { AiError, type Ai, type ReadRequest } from '#/server/ai/ai'
import { sharedAllowance, userAllowance } from '#/server/ai/allowance'
import { createDb } from '#/server/platform/db.server'
import { consumeLimit } from '#/server/platform/limits.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { createR2Storage } from '#/server/platform/storage.server'
import { createSeal } from '#/server/platform/seal.server'
import { rateLimit } from '#/server/db/schema'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { readingRepository } from './reading.repository.server'
import {
  attachReading,
  readPaper,
  type AttachReadingDeps,
  type PaperReadingDeps,
} from './reading.server'
import { hashFile, sealReading } from './sealed-reading'
import { invoice, invoicePeriod, line } from './test-data'

const db = createDb(env.DB)
const r2 = createR2Storage(env.FILES)
const seal = createSeal('a secret of at least some length')
const MORNING = new Date(Date.UTC(2026, 11, 28, 8, 0, 0))

let capture = createCaptureLogger()
let flat = ''
let requests: ReadRequest[] = []
let answer: unknown
let pages = 1
let fails = false
let aiOn = true

const NO_TREATMENT = {
  treatment: 'not_stated',
  decided: null,
  from: null,
  quote: null,
}

/** The model's answer for a notice, with the name and the dates of the form. */
function noticeAnswer(more: Record<string, unknown> = {}) {
  return {
    kind: 'other',
    category: 'notice',
    company: null,
    unit: null,
    periods: [],
    financing_treatment: NO_TREATMENT,
    name: 'Pihatalkoot 9.5.2027',
    date: '2026-12-17',
    about_date: '2026-12-16',
    ...more,
  }
}

const provider: Ai = {
  ask: () => Promise.reject(new Error('These tests ask no question')),
  readDocument: (request) => {
    requests.push(request)
    if (fails) {
      return Promise.reject(new AiError('unavailable', 'down'))
    }
    return Promise.resolve({
      answer,
      pages: Math.min(pages, request.maxPages),
      model: 'test',
    })
  },
}

const pdf = (size = 5000) => {
  const bytes = new Uint8Array(size)
  bytes.set(new TextEncoder().encode('%PDF-1.7\n'))
  return bytes
}

const upload = (bytes: Uint8Array = pdf()) => ({
  size: bytes.byteLength,
  bytes: () => Promise.resolve(bytes),
})

async function exec(sql: string, ...values: (string | number | null)[]) {
  await env.DB.prepare(sql)
    .bind(...values)
    .run()
}

function paperDeps(
  userId = 'annika',
  more: Partial<PaperReadingDeps> = {},
): PaperReadingDeps {
  return {
    userId,
    sharing: sharingRepository(db),
    plans: planRepository(db),
    choice: readingChoiceRepository(db),
    ai: aiOn ? provider : undefined,
    seal,
    consumeLimit: (key, rule, amount) =>
      consumeLimit(db, key, rule, MORNING, amount),
    log: capture.log,
    now: () => MORNING,
    ...more,
  }
}

const readings = readingRepository(db)

function attachDeps(
  userId = 'annika',
  more: Partial<AttachReadingDeps> = {},
): AttachReadingDeps {
  return {
    userId,
    sharing: sharingRepository(db),
    readings,
    storage: r2,
    seal,
    log: capture.log,
    now: () => MORNING,
    ...more,
  }
}

const countOf = async (key: string) =>
  (await db.select().from(rateLimit)).find((row) => row.key === key)?.count

const rows = async (table: string) =>
  (
    await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first<{
      n: number
    }>()
  )?.n

const events = () => capture.lines.map((l) => l.event)

/** A stored document with its file, as the form saved it before the reading came. */
async function addDocument(
  id: string,
  options: { kind?: string; category?: string | null; bytes?: Uint8Array } = {},
) {
  const bytes = options.bytes ?? pdf()
  await exec(
    `INSERT INTO property_documents (id, property_id, kind, category, name, date, key, content_type, size, filename, uploaded_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'Liite 1', '2026-06-02', ?, 'application/pdf', ?, 'liite.pdf', 'annika', 0, 0)`,
    id,
    flat,
    options.kind ?? 'housing_company',
    options.category ?? null,
    `attachments/${id}`,
    bytes.byteLength,
  )
  await r2.put(`attachments/${id}`, bytes, 'application/pdf')
}

/** What `readPaper` returns for the file, which a test then sends with a document. */
async function readSealed(bytes = pdf(), userId = 'annika') {
  const result = await readPaper(paperDeps(userId), {
    propertyId: flat,
    kind: 'housing_company',
    upload: upload(bytes),
  })
  if (!result.ok) {
    throw new Error(result.reason)
  }
  return result
}

beforeEach(async () => {
  capture = createCaptureLogger()
  requests = []
  pages = 1
  fails = false
  aiOn = true
  answer = noticeAnswer()
  await emptyTables(
    'rate_limit',
    'charge_invoice_readings',
    'property_changes',
    'property_documents',
    'plus_subscriptions',
    'ownership_periods',
    'property_access',
    'properties',
    'user',
  )
  for (const name of ['annika', 'jussi', 'liisa']) {
    await addTestUser(name)
  }
  await grantPlus('annika')
  flat = (
    await propertyRepository(db).create(
      'annika',
      {
        streetAddress: 'Koivupolku 7 A 4',
        postcode: '33100',
        city: 'Tampere',
        roomCount: 2,
        floorArea: 485,
      },
      MORNING,
      '2025-03-01',
    )
  ).id
  // Jussi is a member with recording rights, Liisa one without.
  await exec(
    `INSERT INTO property_access (property_id, user_id, role, created_at, recording_granted_at) VALUES (?, 'jussi', 'member', 0, 1), (?, 'liisa', 'member', 0, NULL)`,
    flat,
    flat,
  )
})

describe('Filling in a document from its paper', () => {
  test('A paper fills in the document', async () => {
    const result = await readPaper(paperDeps(), {
      propertyId: flat,
      kind: 'housing_company',
      upload: upload(),
    })

    expect(result).toMatchObject({
      ok: true,
      suggestion: {
        name: 'Pihatalkoot 9.5.2027',
        date: '2026-12-17',
        category: 'notice',
      },
    })
    expect(requests).toHaveLength(1)
    expect(requests[0]).toMatchObject({ feature: 'charge_invoice' })
    expect(await countOf(userAllowance('annika').key)).toBe(1)
    expect(events()).toEqual(['charge_invoice.read'])
  })

  test('A reading that gives no name or date suggests none', async () => {
    answer = noticeAnswer({
      category: null,
      name: null,
      date: null,
      about_date: null,
    })

    const result = await readSealed()

    expect(result.suggestion).toEqual({
      name: null,
      date: null,
      category: null,
    })
  })

  test('A reading that breaks its schema suggests nothing and is not an error', async () => {
    answer = { nonsense: true }

    const result = await readSealed()

    expect(result.suggestion).toEqual({
      name: null,
      date: null,
      category: null,
    })
    expect(events()).toContain('charge_invoice.answer_invalid')
  })

  describe('Reading a charge invoice', () => {
    test('A form left unsaved stores nothing', async () => {
      pages = 3

      await readSealed()

      expect(await rows('property_documents')).toBe(0)
      expect(await rows('charge_invoice_readings')).toBe(0)
      expect(
        (await env.FILES.list({ prefix: 'attachments/' })).objects,
      ).toEqual([])
      expect(await countOf(userAllowance('annika').key)).toBe(3)
      expect(await countOf(sharedAllowance.key)).toBe(3)
    })

    test("A lease's file is not read before saving", async () => {
      for (const kind of ['lease', 'other']) {
        const result = await readPaper(paperDeps(), {
          propertyId: flat,
          kind,
          upload: upload(),
        })

        expect(result).toEqual({ ok: false, reason: 'document_not_found' })
      }
      expect(requests).toEqual([])
      expect(await countOf(userAllowance('annika').key)).toBeUndefined()
    })
  })

  test.each([
    [
      'without Plus',
      async () => {
        await emptyTables('plus_subscriptions')
      },
      'reading_not_available',
    ],
    [
      'with the switch off',
      async () => {
        await readingChoiceRepository(db).set('annika', false, MORNING)
      },
      'reading_not_available',
    ],
    [
      'with AI off',
      () => {
        aiOn = false
        return Promise.resolve()
      },
      'reading_unavailable',
    ],
  ])(
    'A file is refused %s: nothing sent or counted',
    async (_name, setUp, reason) => {
      await setUp()

      const result = await readPaper(paperDeps(), {
        propertyId: flat,
        kind: 'housing_company',
        upload: upload(),
      })

      expect(result).toEqual({ ok: false, reason })
      expect(requests).toEqual([])
      expect(await countOf(userAllowance('annika').key)).toBeUndefined()
    },
  )

  test('A file over 2 MB is refused by its size without reading it', async () => {
    let read = false
    const result = await readPaper(paperDeps(), {
      propertyId: flat,
      kind: 'housing_company',
      upload: {
        size: MAX_READING_BYTES + 1,
        bytes: () => {
          read = true
          return Promise.resolve(pdf())
        },
      },
    })

    expect(result).toEqual({ ok: false, reason: 'reading_file_too_large' })
    expect(read).toBe(false)
    expect(requests).toEqual([])
    expect(await countOf(userAllowance('annika').key)).toBeUndefined()
  })

  test('A file of another type is refused and counts nothing', async () => {
    const result = await readPaper(paperDeps(), {
      propertyId: flat,
      kind: 'housing_company',
      upload: upload(new TextEncoder().encode('just text')),
    })

    expect(result).toEqual({ ok: false, reason: 'reading_unavailable' })
    expect(requests).toEqual([])
    expect(await countOf(userAllowance('annika').key)).toBeUndefined()
    expect(events()).toEqual(['charge_invoice.refused'])
  })

  test('A member without recording rights is refused', async () => {
    const result = await readPaper(paperDeps('liisa'), {
      propertyId: flat,
      kind: 'housing_company',
      upload: upload(),
    })

    expect(result).toEqual({ ok: false, reason: 'sharing_owner_only' })
    expect(requests).toEqual([])
    expect(await countOf(userAllowance('liisa').key)).toBeUndefined()
  })

  test("A flat that isn't the user's is not found", async () => {
    await addTestUser('stranger')

    const result = await readPaper(paperDeps('stranger'), {
      propertyId: flat,
      kind: 'housing_company',
      upload: upload(),
    })

    expect(result).toMatchObject({ ok: false })
    expect(requests).toEqual([])
  })

  test("The day's readings are used up", async () => {
    const own = userAllowance('annika')
    await consumeLimit(db, own.key, own.rule, MORNING, 20)

    const result = await readPaper(paperDeps(), {
      propertyId: flat,
      kind: 'housing_company',
      upload: upload(),
    })

    expect(result).toMatchObject({
      ok: false,
      reason: 'reading_limit_reached',
    })
    expect(requests).toEqual([])
  })

  test('A failing provider stores and seals nothing', async () => {
    fails = true

    const result = await readPaper(paperDeps(), {
      propertyId: flat,
      kind: 'housing_company',
      upload: upload(),
    })

    expect(result).toEqual({ ok: false, reason: 'reading_unavailable' })
    expect(await rows('charge_invoice_readings')).toBe(0)
  })

  test('A long paper is asked for its first 12 pages', async () => {
    pages = 36

    await readSealed()

    expect(requests[0]?.maxPages).toBe(12)
    expect(await countOf(userAllowance('annika').key)).toBe(12)
  })
})

describe("Saving before a paper's reading has come", () => {
  test('A reading that comes after the save is stored', async () => {
    const bytes = pdf()
    await addDocument('doc', { bytes })
    const { sealed } = await readSealed(bytes)
    const counted = await countOf(userAllowance('annika').key)

    const result = await attachReading(attachDeps(), {
      propertyId: flat,
      documentId: 'doc',
      sealed,
    })

    expect(result).toEqual({ ok: true, stored: true, hasReading: true })
    expect((await readings.find('doc'))?.pages).toBe(1)
    expect(events()).toContain('charge_invoice.reading_stored')
    // Storing sends nothing and counts nothing.
    expect(requests).toHaveLength(1)
    expect(await countOf(userAllowance('annika').key)).toBe(counted)
  })

  test('A late reading fills in an empty category and keeps a chosen one', async () => {
    const bytes = pdf()
    await addDocument('empty', { bytes })
    await addDocument('chosen', { bytes, category: 'minutes' })
    const { sealed } = await readSealed(bytes)

    for (const documentId of ['empty', 'chosen']) {
      await attachReading(attachDeps(), {
        propertyId: flat,
        documentId,
        sealed,
      })
    }

    const categories = async (id: string) =>
      (await readings.document(id))?.category
    expect(await categories('empty')).toBe('notice')
    expect(await categories('chosen')).toBe('minutes')
  })

  describe('A reading is stored with the file it was made from', () => {
    test("A member without recording rights can't attach a reading", async () => {
      const bytes = pdf()
      await addDocument('doc', { bytes })
      const { sealed } = await readSealed(bytes)

      const result = await attachReading(attachDeps('liisa'), {
        propertyId: flat,
        documentId: 'doc',
        sealed,
      })

      expect(result).toEqual({ ok: false, reason: 'sharing_owner_only' })
      expect(await readings.find('doc')).toBeUndefined()
    })

    test('A sealed reading keeps its summary and dates', async () => {
      answer = noticeAnswer({
        summary: [{ text: 'Lukitus uusitaan.', status: 'decided', page: 1 }],
        dates: [{ date: '2027-02-03', time: null, what: 'Tarkastus', page: 1 }],
      })
      const bytes = pdf()
      await addDocument('doc', { bytes })
      const { sealed } = await readSealed(bytes)

      await attachReading(attachDeps(), {
        propertyId: flat,
        documentId: 'doc',
        sealed,
      })

      const stored = (await readings.find('doc'))?.reading
      expect(stored?.summary).toEqual([
        { text: 'Lukitus uusitaan.', status: 'decided', page: 1 },
      ])
      expect(stored?.dates).toEqual([
        { date: '2027-02-03', time: null, what: 'Tarkastus', page: 1 },
      ])
    })

    test('The first stored reading stays', async () => {
      const bytes = pdf()
      await addDocument('doc', { bytes })
      const first = (await readSealed(bytes)).sealed
      answer = noticeAnswer({ category: 'minutes' })
      const second = (await readSealed(bytes)).sealed

      await attachReading(attachDeps(), {
        propertyId: flat,
        documentId: 'doc',
        sealed: first,
      })
      const result = await attachReading(attachDeps(), {
        propertyId: flat,
        documentId: 'doc',
        sealed: second,
      })

      expect(result).toEqual({ ok: true, stored: false, hasReading: true })
      expect((await readings.find('doc'))?.reading.category).toBe('notice')
    })

    test('A stored file too large to have been read is logged as such', async () => {
      const { sealed } = await readSealed()
      await addDocument('doc')
      await env.DB.prepare(
        "UPDATE property_documents SET size = ? WHERE id = 'doc'",
      )
        .bind(MAX_READING_BYTES + 1)
        .run()

      const result = await attachReading(attachDeps(), {
        propertyId: flat,
        documentId: 'doc',
        sealed,
      })

      expect(result).toEqual({ ok: false, reason: 'reading_unavailable' })
      expect(
        capture.lines.find((l) => l.event === 'charge_invoice.reading_refused'),
      ).toMatchObject({ level: 'warn', problem: 'too_large' })
    })
  })

  test('A reading of another file, another user or another flat is refused', async () => {
    await addDocument('doc')
    const ofOther = (await readSealed(pdf(5001))).sealed
    const sealedFor = async (userId: string, propertyId: string) =>
      sealReading(
        seal,
        {
          userId,
          propertyId,
          file: await hashFile(pdf()),
          reading: invoice([
            invoicePeriod([line('maintenance', 'Hoitovastike', 22800)]),
          ]),
          pages: 1,
          pagesAsked: 12,
          model: 'test',
        },
        MORNING,
      )

    for (const sealed of [
      ofOther,
      await sealedFor('jussi', flat),
      await sealedFor('annika', 'elsewhere'),
      'garbage',
    ]) {
      const result = await attachReading(attachDeps(), {
        propertyId: flat,
        documentId: 'doc',
        sealed,
      })
      expect(result).toEqual({ ok: true, stored: false, hasReading: false })
    }

    expect(await readings.find('doc')).toBeUndefined()
    const problems = capture.lines
      .filter((l) => l.event === 'charge_invoice.reading_refused')
      .map((l) => l.problem)
    expect(problems).toEqual([
      'other_file',
      'other_user',
      'other_flat',
      'not_sealed',
    ])
  })

  test('A lease or another document gets no reading', async () => {
    const bytes = pdf()
    await addDocument('lease', { kind: 'lease', bytes })
    const { sealed } = await readSealed(bytes)

    const result = await attachReading(attachDeps(), {
      propertyId: flat,
      documentId: 'lease',
      sealed,
    })

    expect(result).toEqual({ ok: false, reason: 'document_not_found' })
    expect(await readings.find('lease')).toBeUndefined()
  })

  test("Another flat's document is not found", async () => {
    const bytes = pdf()
    await addDocument('doc', { bytes })
    const { sealed } = await readSealed(bytes)

    const result = await attachReading(attachDeps(), {
      propertyId: 'elsewhere',
      documentId: 'doc',
      sealed,
    })

    expect(result).toMatchObject({ ok: false })
    expect(await readings.find('doc')).toBeUndefined()
  })

  test('The log lines name no value read from the file', async () => {
    answer = noticeAnswer({ name: 'Salainen nimi', company: 'As Oy Salainen' })
    const bytes = pdf()
    await addDocument('doc', { bytes })
    const { sealed } = await readSealed(bytes)
    await attachReading(attachDeps(), {
      propertyId: flat,
      documentId: 'doc',
      sealed,
    })

    expect(JSON.stringify(capture.lines)).not.toContain('Salainen')
    expect(JSON.stringify(capture.lines)).not.toContain('2026-12-17')
  })
})
