import { ignoreChangeNotifications } from '#/test/change-notifications'
import { recordedChanges } from '#/test/changes'
import { changeRepository } from '#/features/change-history/change.repository.server'
import { readingRepository } from '#/features/charge-invoice-reading/reading.repository.server'
import {
  hashFile,
  sealReading,
} from '#/features/charge-invoice-reading/sealed-reading'
import {
  invoice,
  invoicePeriod,
  line,
} from '#/features/charge-invoice-reading/test-data'
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { tenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import type { Upload } from '#/features/transactions/transactions.server'
import type { FileStorage } from '#/server/files/storage'
import { usageOf } from '#/server/db/storage-usage'
import { createDb } from '#/server/platform/db.server'
import { createSeal } from '#/server/platform/seal.server'
import {
  createCaptureLogger,
  type LogLine,
} from '#/server/platform/logger.server'
import { createR2Storage } from '#/server/platform/storage.server'
import { grantPlus, removePlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { documentResponse } from './document-response.server'
import {
  documentRepository,
  type DocumentFields,
  type DocumentRepository,
} from './document.repository.server'
import {
  addDocument,
  deleteDocument,
  getDocument,
  getDocuments,
  getNewDocument,
  updateDocument,
  type AddDocumentDeps,
} from './documents.server'

const db = createDb(env.DB)
const r2 = createR2Storage(env.FILES)
const seal = createSeal('a secret of at least some length')
const now = new Date(Date.UTC(2026, 10, 25, 10, 0, 0))
let captured: LogLine[][] = []
const logLines = () => captured.flat()
const events = () => logLines().map((line) => line.event)
let flat = ''
let other = ''

function deps(
  userId: string,
  storage: FileStorage = r2,
  documents: DocumentRepository = documentRepository(db),
): AddDocumentDeps {
  const capture = createCaptureLogger()
  captured.push(capture.lines)
  return {
    userId,
    documents,
    readings: readingRepository(db),
    seal,
    properties: propertyRepository(db),
    sharing: sharingRepository(db),
    tenancies: tenancyRepository(db),
    storage,
    log: capture.log,
    changes: changeRepository(db),
    notify: ignoreChangeNotifications,
    now: () => now,
  }
}

const statement: DocumentFields = {
  kind: 'housing_company',
  category: 'financial_statement',
  name: 'Tilinpäätös 2025',
  date: '2026-04-28',
  tenancyId: null,
}

const pdf = (size = 300_000): Upload => {
  const bytes = new Uint8Array(size)
  bytes.set(new TextEncoder().encode('%PDF-1.7\n'))
  bytes[size - 1] = 0x0a
  return { bytes, filename: 'tilinpaatos_2025.pdf' }
}

const fileKeys = async () =>
  (await env.FILES.list({ prefix: 'attachments/' })).objects.map((o) => o.key)

async function exec(sql: string, ...values: (string | number | null)[]) {
  await env.DB.prepare(sql)
    .bind(...values)
    .run()
}

async function added(userId = 'annika', fields = statement) {
  const result = await addDocument(deps(userId), flat, fields, pdf())
  if (!result.ok) {
    throw new Error(result.reason)
  }
  return result.documentId
}

/** Document rows straight in: only the recorded sizes count. */
async function recordDocuments(userId: string, files: number, size: number) {
  await exec(
    `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${String(files)})
     INSERT INTO property_documents (id, property_id, kind, name, date, key, content_type, size, filename, uploaded_by, created_at, updated_at)
     SELECT ? || '-d' || i, ?, 'other', 'Dokumentti', '2026-11-21', 'attachments/' || ? || i, 'application/pdf', ?, 'd.pdf', ?, 0, 0 FROM n`,
    userId,
    flat,
    userId,
    size,
    userId,
  )
}

/** Receipt rows straight in, each with an entry of its own. */
async function recordReceipts(userId: string, files: number, size: number) {
  const numbers = `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${String(files)})`
  await exec(
    `${numbers} INSERT INTO transactions (id, property_id, type, category, amount, date, created_by, created_at, updated_at)
     SELECT ? || '-t' || i, ?, 'expense', 'annual_repair', 100, '2026-11-12', ?, 0, 0 FROM n`,
    userId,
    flat,
    userId,
  )
  await exec(
    `${numbers} INSERT INTO receipts (id, transaction_id, key, content_type, size, filename, uploaded_by, created_at)
     SELECT ? || '-r' || i, ? || '-t' || i, 'receipts/' || ? || i, 'image/jpeg', ?, 'k.jpg', ?, 0 FROM n`,
    userId,
    userId,
    userId,
    size,
    userId,
  )
}

beforeEach(async () => {
  captured = []
  await emptyTables(
    'rate_limit',
    'charge_invoice_readings',
    'plus_subscriptions',
    'property_documents',
    'receipts',
    'transactions',
    'tenancy_rents',
    'tenancy_tenants',
    'tenancies',
    'ownership_periods',
    'property_invitations',
    'property_access',
    'properties',
    'user',
  )
  for (const key of await fileKeys()) {
    await env.FILES.delete(key)
  }
  await addTestUser('annika')
  await addTestUser('jussi')
  await addTestUser('outsider')
  // Several flats of one owner: Plus lifts the free tier's limit.
  await grantPlus('annika')
  const create = async (address: string) =>
    (
      await propertyRepository(db).create(
        'annika',
        {
          streetAddress: address,
          postcode: '33100',
          city: 'Tampere',
          roomCount: 2,
          floorArea: 485,
        },
        now,
        '2025-03-01',
      )
    ).id
  flat = await create('Kuusikuja 3 B 12')
  other = await create('Koivupolku 7 A 4')
  await exec(
    "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'jussi', 'member', 0)",
    flat,
  )
  await exec(
    `INSERT INTO tenancies (id, property_id, contract_type, contract_made, valid_from, due_day, created_by, created_at, updated_at)
     VALUES ('aino', ?, 'open_ended', '2025-02-01', '2025-03-01', 5, 'annika', 0, 0),
            ('toinen', ?, 'open_ended', '2025-02-01', '2025-03-01', 5, 'annika', 0, 0)`,
    flat,
    other,
  )
  await exec(
    `INSERT INTO tenancy_tenants (id, tenancy_id, position, first_name, last_name)
     VALUES ('tt-aino', 'aino', 0, 'Aino', 'Koski'),
            ('tt-toinen', 'toinen', 0, 'Mikko', 'Lehtinen')`,
  )
})

describe('Adding a document', () => {
  test('an owner adds a document with its file', async () => {
    const result = await addDocument(deps('annika'), flat, statement, pdf())
    expect(result.ok).toBe(true)
    expect(await fileKeys()).toHaveLength(1)
    expect(events()).toContain('document.added')
  })

  test("A member can't add a document", async () => {
    expect(await addDocument(deps('jussi'), flat, statement, pdf())).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect(await fileKeys()).toEqual([])
    expect(await documentRepository(db).countForProperty(flat)).toBe(0)
  })

  test('a flat without access is not found', async () => {
    expect(await addDocument(deps('outsider'), flat, statement, pdf())).toEqual(
      { ok: false, reason: 'property_not_found' },
    )
  })

  test('a file is removed when the insert misses', async () => {
    const failing = {
      ...documentRepository(db),
      add: () => Promise.resolve(null),
    } as DocumentRepository
    const result = await addDocument(
      deps('annika', r2, failing),
      flat,
      statement,
      pdf(),
    )
    expect(result.ok).toBe(false)
    expect(await fileKeys()).toEqual([])
  })

  test('a file is removed when the insert throws', async () => {
    const failing = {
      ...documentRepository(db),
      add: () => Promise.reject(new Error('D1 is down')),
    } as DocumentRepository
    await expect(
      addDocument(deps('annika', r2, failing), flat, statement, pdf()),
    ).rejects.toThrow('D1 is down')
    expect(await fileKeys()).toEqual([])
  })
})

describe('Document files', () => {
  test('A PDF is stored as it is', async () => {
    const upload = pdf()
    const id = await added()
    const found = await documentRepository(db).findForAccess(id)
    const stored = await r2.get(found?.key ?? '')
    expect(found?.contentType).toBe('application/pdf')
    expect(stored).not.toBeNull()
    expect(
      new Uint8Array(await new Response(stored?.body).arrayBuffer()),
    ).toEqual(upload.bytes)
  })

  test("A file that isn't an image or a PDF is refused", async () => {
    const text = {
      bytes: new TextEncoder().encode('tämä on tekstiä'),
      filename: 'sopimus.pdf',
    }
    expect(await addDocument(deps('annika'), flat, statement, text)).toEqual({
      ok: false,
      reason: 'document_unsupported_type',
    })
    expect(await fileKeys()).toEqual([])
    expect(await documentRepository(db).countForProperty(flat)).toBe(0)
    expect(events()).toContain('document.refused')
  })

  test('A file over 10 MB is refused', async () => {
    expect(
      await addDocument(deps('annika'), flat, statement, pdf(11 * 1024 * 1024)),
    ).toEqual({ ok: false, reason: 'document_too_large' })
    expect(await fileKeys()).toEqual([])
    expect(await documentRepository(db).countForProperty(flat)).toBe(0)
  })
})

describe("A lease's tenancy", () => {
  test('a lease keeps the flat’s tenancy', async () => {
    const id = await added('annika', {
      ...statement,
      kind: 'lease',
      tenancyId: 'aino',
    })
    const result = await getDocument(deps('annika'), flat, id)
    expect(result).toMatchObject({
      ok: true,
      document: {
        tenancyId: 'aino',
        tenants: [expect.objectContaining({ firstName: 'Aino' })],
      },
    })
  })

  test("Another flat's tenancy is refused", async () => {
    expect(
      await addDocument(
        deps('annika'),
        flat,
        { ...statement, kind: 'lease', tenancyId: 'toinen' },
        pdf(),
      ),
    ).toEqual({ ok: false, reason: 'tenancy_not_found' })
    expect(await fileKeys()).toEqual([])
    expect(await documentRepository(db).countForProperty(flat)).toBe(0)
  })

  test('the owner’s options list the current tenancy first', async () => {
    await exec(
      `INSERT INTO tenancies (id, property_id, contract_type, contract_made, valid_from, valid_to, due_day, created_by, created_at, updated_at)
       VALUES ('vanha', ?, 'open_ended', '2020-01-01', '2020-02-01', '2021-01-31', 5, 'annika', 0, 0)`,
      flat,
    )
    await exec(
      `INSERT INTO tenancy_tenants (id, tenancy_id, position, first_name, last_name)
       VALUES ('tt-vanha', 'vanha', 0, 'Vanha', 'Vuokralainen')`,
    )
    await exec(
      "UPDATE tenancies SET valid_from = '2021-03-01' WHERE id = 'aino'",
    )
    const id = await added()
    const result = await getDocument(deps('annika'), flat, id)
    expect(result.ok && result.tenancies.map((t) => t.id)).toEqual([
      'aino',
      'vanha',
    ])
    const member = await getDocument(deps('jussi'), flat, id)
    expect(member.ok && member.tenancies).toEqual([])
  })
})

describe('The add form', () => {
  test('gives an owner the tenancies and today, a member nothing', async () => {
    expect(await getNewDocument(deps('annika'), flat)).toMatchObject({
      ok: true,
      today: '2026-11-25',
      tenancies: [{ id: 'aino', tenantName: 'Aino Koski' }],
    })
    expect(await getNewDocument(deps('jussi'), flat)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect(await getNewDocument(deps('outsider'), flat)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })
})

describe('The documents page', () => {
  test('lists documents for owners and members', async () => {
    await added()
    const owner = await getDocuments(deps('annika'), flat)
    expect(owner.ok && owner.documents).toHaveLength(1)
    const member = await getDocuments(deps('jussi'), flat)
    expect(member.ok && member.documents).toHaveLength(1)
    expect(await getDocuments(deps('outsider'), flat)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })
})

describe('Document details', () => {
  test('A deleted document is not found', async () => {
    const id = await added()
    await deleteDocument(deps('annika'), flat, id)
    expect(await getDocument(deps('annika'), flat, id)).toEqual({
      ok: false,
      reason: 'document_not_found',
    })
  })

  test('another flat’s document is not found through this flat', async () => {
    const id = await added()
    expect(await getDocument(deps('annika'), other, id)).toEqual({
      ok: false,
      reason: 'document_not_found',
    })
  })
})

describe('Viewing and downloading a document', () => {
  const respond = (userId: string | undefined, id: string, download = false) =>
    documentResponse(
      {
        userId,
        documents: documentRepository(db),
        sharing: sharingRepository(db),
        storage: r2,
      },
      id,
      { download },
    )

  test('A member downloads a document', async () => {
    const id = await added()
    const response = await respond('jussi', id, true)
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Disposition')).toContain(
      'attachment; filename="tilinpaatos_2025.pdf"',
    )
    const inline = await respond('jussi', id)
    expect(inline.headers.get('Content-Disposition')).toContain('inline')
  })

  test("A user without access can't open a document's file", async () => {
    const id = await added()
    for (const userId of ['outsider', undefined]) {
      const response = await respond(userId, id)
      expect(response.status).toBe(404)
      expect(await response.text()).toBe('Not found')
    }
    expect((await respond('annika', 'missing')).status).toBe(404)
  })

  test('a missing file is not found', async () => {
    const id = await added()
    for (const key of await fileKeys()) {
      await env.FILES.delete(key)
    }
    expect((await respond('annika', id)).status).toBe(404)
  })
})

describe('Editing a document', () => {
  test('Renaming a document', async () => {
    const id = await added()
    const before = await documentRepository(db).findForAccess(id)
    expect(
      await updateDocument(deps('annika'), flat, id, {
        ...statement,
        name: 'Tilinpäätös ja toimintakertomus 2025',
      }),
    ).toEqual({ ok: true })
    const after = await documentRepository(db).findDetails(id)
    expect(after?.name).toBe('Tilinpäätös ja toimintakertomus 2025')
    expect(await documentRepository(db).findForAccess(id)).toEqual(before)
    expect(events()).toContain('document.changed')
  })

  test('Changing a lease to another kind removes its tenancy', async () => {
    const id = await added('annika', {
      ...statement,
      kind: 'lease',
      tenancyId: 'aino',
    })
    await updateDocument(deps('annika'), flat, id, {
      ...statement,
      kind: 'other',
      tenancyId: 'aino',
    })
    expect(await documentRepository(db).findDetails(id)).toMatchObject({
      kind: 'other',
      tenancyId: null,
    })
  })

  test('Editing a deleted document is refused', async () => {
    const id = await added()
    await deleteDocument(deps('annika'), flat, id)
    expect(await updateDocument(deps('annika'), flat, id, statement)).toEqual({
      ok: false,
      reason: 'document_not_found',
    })
  })

  test("A member can't edit a document", async () => {
    const id = await added()
    expect(
      await updateDocument(deps('jussi'), flat, id, {
        ...statement,
        name: 'Muutettu',
      }),
    ).toEqual({ ok: false, reason: 'sharing_owner_only' })
    expect((await documentRepository(db).findDetails(id))?.name).toBe(
      'Tilinpäätös 2025',
    )
  })

  test("another flat's tenancy is refused", async () => {
    const id = await added()
    expect(
      await updateDocument(deps('annika'), flat, id, {
        ...statement,
        kind: 'lease',
        tenancyId: 'toinen',
      }),
    ).toEqual({ ok: false, reason: 'tenancy_not_found' })
  })
})

describe('Deleting a document', () => {
  test('removes the document and its file', async () => {
    const id = await added()
    expect(await deleteDocument(deps('annika'), flat, id)).toEqual({ ok: true })
    expect(await fileKeys()).toEqual([])
    expect(await documentRepository(db).countForProperty(flat)).toBe(0)
    expect(events()).toContain('document.deleted')
  })

  test("A member can't delete a document", async () => {
    const id = await added()
    expect(await deleteDocument(deps('jussi'), flat, id)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect(await fileKeys()).toHaveLength(1)
    expect(await documentRepository(db).countForProperty(flat)).toBe(1)
  })

  test('deleting a document that is gone is refused', async () => {
    const id = await added()
    await deleteDocument(deps('annika'), flat, id)
    expect(await deleteDocument(deps('annika'), flat, id)).toEqual({
      ok: false,
      reason: 'document_not_found',
    })
  })

  test('a failed file delete is logged and the deletion still succeeds', async () => {
    const id = await added()
    const failing: FileStorage = {
      ...r2,
      deleteMany: () => Promise.reject(new Error('R2 is down')),
    }
    expect(await deleteDocument(deps('annika', failing), flat, id)).toEqual({
      ok: true,
    })
    expect(await documentRepository(db).countForProperty(flat)).toBe(0)
    expect(logLines().find((line) => line.level === 'error')?.event).toBe(
      'document.file_delete_failed',
    )
  })
})

describe('Storage quota by plan', () => {
  const FREE = 104_857_600

  /** Annika on the free tier, with one flat. */
  async function onFreeTier() {
    await exec('DELETE FROM properties WHERE id = ?', other)
    await removePlus('annika')
  }

  test('Receipts and documents count together', async () => {
    await onFreeTier()
    await recordReceipts('annika', 1, 60_000_000)
    await recordDocuments('annika', 1, 44_400_000)
    expect(
      await addDocument(deps('annika'), flat, statement, pdf(500_000)),
    ).toEqual({ ok: false, reason: 'storage_quota_full' })
    expect(await fileKeys()).toEqual([])
    expect(await documentRepository(db).countForProperty(flat)).toBe(1)
    expect(events()).toContain('document.quota_exceeded')
  })

  test('A flat covered twice counts toward both holders', async () => {
    await grantPlus('annika')
    await grantPlus('jussi')
    await exec(
      "UPDATE property_access SET role = 'owner' WHERE user_id = 'jussi'",
    )

    expect(
      (await addDocument(deps('jussi'), flat, statement, pdf(2_000_000))).ok,
    ).toBe(true)

    expect(await usageOf(db, 'annika')).toBe(2_000_000)
    expect(await usageOf(db, 'jussi')).toBe(2_000_000)
  })

  test('a Plus holder covering the flat is refused when its quota is full', async () => {
    await grantPlus('annika')
    await exec(
      "UPDATE property_access SET role = 'owner' WHERE user_id = 'jussi'",
    )
    await recordDocuments('annika', 1, 5_368_709_120 - 1000)

    expect(
      await addDocument(deps('jussi'), flat, statement, pdf(300_000)),
    ).toEqual({ ok: false, reason: 'storage_quota_full' })
    expect(await fileKeys()).toEqual([])
  })

  test("Another uploader's files on an uncovered flat don't count", async () => {
    await onFreeTier()
    await exec(
      "UPDATE property_access SET role = 'owner' WHERE user_id = 'jussi'",
    )
    await recordDocuments('jussi', 1, 104_400_000)
    expect(
      (await addDocument(deps('annika'), flat, statement, pdf(500_000))).ok,
    ).toBe(true)
  })

  test('the write itself refuses a document over the quota', async () => {
    await onFreeTier()
    await recordDocuments('annika', 1, FREE - 400_000)
    // Both checks before the writes see room for one document of 300 000
    // bytes; only one write fits.
    const results = await Promise.all([
      addDocument(deps('annika'), flat, statement, pdf()),
      addDocument(deps('annika'), flat, statement, pdf()),
    ])
    expect(results.map((result) => result.ok).sort()).toEqual([false, true])
    expect(results).toContainEqual({ ok: false, reason: 'storage_quota_full' })
    expect(await fileKeys()).toHaveLength(1)
  })
})

describe("Recording a flat's changes", () => {
  test('a document added is recorded with the document as subject', async () => {
    const result = await addDocument(deps('annika'), flat, statement, pdf())
    if (!result.ok) {
      throw new Error(result.reason)
    }

    expect(await recordedChanges(flat)).toEqual([
      ['document.added', result.documentId, 'annika'],
    ])
  })
})

describe("A housing company paper's category", () => {
  test('A lease has no category', async () => {
    const id = await added('annika', {
      ...statement,
      kind: 'lease',
      category: 'minutes',
    })
    expect((await documentRepository(db).findDetails(id))?.category).toBeNull()
  })

  test('The user chooses the category', async () => {
    const id = await added('annika', {
      ...statement,
      category: 'meeting_invitation',
    })
    expect((await documentRepository(db).findDetails(id))?.category).toBe(
      'meeting_invitation',
    )
  })

  test('Changing a housing company paper to another kind removes its category', async () => {
    const id = await added()
    const result = await updateDocument(deps('annika'), flat, id, {
      ...statement,
      kind: 'other',
    })
    expect(result.ok).toBe(true)
    const details = await documentRepository(db).findDetails(id)
    expect(details?.kind).toBe('other')
    expect(details?.category).toBeNull()
  })
})

describe('A reading is stored with the file it was made from', () => {
  const reading = (more: Partial<ReturnType<typeof invoice>> = {}) =>
    invoice([invoicePeriod([line('maintenance', 'Hoitovastike', 22800)])], more)

  /** The paper's reading as the server seals it when the file is read. */
  async function sealed(
    upload: Upload,
    made: { userId?: string; propertyId?: string; at?: Date } = {},
    stored = reading(),
  ) {
    return sealReading(
      seal,
      {
        userId: made.userId ?? 'annika',
        propertyId: made.propertyId ?? flat,
        file: await hashFile(new Uint8Array(upload.bytes)),
        reading: stored,
        pages: 2,
        pagesAsked: 12,
        model: 'test',
      },
      made.at ?? now,
    )
  }

  const paper = { ...statement, category: null }
  const readingOf = async (id: string) =>
    (await readingRepository(db).find(id))?.reading
  const refusals = () =>
    logLines().filter((line) => line.event === 'charge_invoice.reading_refused')
  const countedLimits = async () =>
    (
      await env.DB.prepare('SELECT COUNT(*) AS n FROM rate_limit').first<{
        n: number
      }>()
    )?.n

  /** Adds `upload` as a paper with a reading sealed by `text`. */
  async function addWith(
    text: string,
    upload: Upload,
    userId = 'annika',
    fields: DocumentFields = paper,
    at = now,
  ) {
    const result = await addDocument(
      { ...deps(userId), now: () => at },
      flat,
      fields,
      upload,
      text,
    )
    if (!result.ok) {
      throw new Error(result.reason)
    }
    return result.documentId
  }

  test('A reading is stored with its new document', async () => {
    const upload = pdf()

    const id = await addWith(await sealed(upload), upload)

    expect(await readingOf(id)).toEqual(reading())
    expect(events()).toContain('charge_invoice.reading_stored')
    expect(refusals()).toEqual([])
    // Nothing was sent to the provider and nothing counted.
    expect(await countedLimits()).toBe(0)
  })

  test('A reading of another file is refused', async () => {
    const other = pdf(300_001)

    const id = await addWith(await sealed(other), pdf())

    expect(await readingOf(id)).toBeUndefined()
    expect(refusals()).toMatchObject([{ level: 'warn', problem: 'other_file' }])
  })

  test('A changed reading is refused', async () => {
    const upload = pdf()
    const [body, signature] = (await sealed(upload)).split('.')
    const changed = atob(
      body.replaceAll('-', '+').replaceAll('_', '/'),
    ).replace('22800', '12800')
    const forged = `${btoa(changed).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')}.${signature}`
    expect(changed).toContain('12800')

    const id = await addWith(forged, upload)

    expect(await readingOf(id)).toBeUndefined()
    expect(refusals()).toMatchObject([{ problem: 'not_sealed' }])
  })

  test("Another user's or another flat's reading is refused", async () => {
    // Jussi is a co-owner here.
    await exec(
      "UPDATE property_access SET role = 'owner' WHERE property_id = ? AND user_id = 'jussi'",
      flat,
    )
    const upload = pdf()

    const forAnnika = await sealed(upload, { userId: 'annika' })
    const jussis = await addWith(forAnnika, upload, 'jussi')
    const elsewhere = await addWith(
      await sealed(upload, { propertyId: other }),
      upload,
    )

    expect(await readingOf(jussis)).toBeUndefined()
    expect(await readingOf(elsewhere)).toBeUndefined()
    expect(refusals().map((line) => line.problem)).toEqual([
      'other_user',
      'other_flat',
    ])
  })

  test('A reading over a day old is refused', async () => {
    const upload = pdf()
    const read = new Date(Date.UTC(2026, 11, 28, 6, 0, 0))
    const text = await sealed(upload, { at: read })

    const late = await addWith(
      text,
      upload,
      'annika',
      paper,
      new Date(read.getTime() + 24 * 3600_000 + 60_000),
    )
    const inTime = await addWith(
      text,
      pdf(),
      'annika',
      paper,
      new Date(read.getTime() + 3600_000),
    )

    expect(await readingOf(late)).toBeUndefined()
    expect(refusals()).toMatchObject([{ problem: 'expired' }])
    // The second document's file is the same bytes as the first's.
    expect(await readingOf(inTime)).toEqual(reading())
  })

  test('A lease never gets a reading', async () => {
    const upload = pdf()

    const id = await addWith(await sealed(upload), upload, 'annika', {
      ...statement,
      kind: 'lease',
      category: null,
      tenancyId: 'aino',
    })

    expect(await readingOf(id)).toBeUndefined()
    expect(refusals()).toMatchObject([{ problem: 'not_stored' }])
  })

  describe("A housing company paper's category", () => {
    test('A category removed on the form stays away', async () => {
      const upload = pdf()
      const text = await sealed(upload, {}, reading({ category: 'notice' }))

      const id = await addWith(text, upload)

      expect(
        (await documentRepository(db).findDetails(id))?.category,
      ).toBeNull()
      expect((await readingRepository(db).find(id))?.reading.category).toBe(
        'notice',
      )
    })
  })

  test('A reading that fails to store leaves the document saved', async () => {
    const upload = pdf()
    const failing = {
      ...deps('annika'),
      readings: {
        store: () => Promise.reject(new Error('D1 is down')),
      },
    }

    const result = await addDocument(
      failing,
      flat,
      paper,
      upload,
      await sealed(upload),
    )

    expect(result.ok).toBe(true)
    expect(events()).toContain('document.added')
    expect(refusals()).toMatchObject([
      { level: 'warn', problem: 'store_failed' },
    ])
  })

  test('The log lines name no value read from the file', async () => {
    const upload = pdf()
    await addWith(
      await sealed(upload, {}, reading({ company: 'As Oy Salainen' })),
      upload,
    )

    expect(JSON.stringify(logLines())).not.toContain('Salainen')
    expect(JSON.stringify(logLines())).not.toContain('22800')
  })
})
