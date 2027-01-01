import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { changeRepository } from '#/features/change-history/change.repository.server'
import { documentRepository } from '#/features/documents/document.repository.server'
import type { RecordedChange } from '#/features/change-history/record.server'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { readingChoiceRepository } from '#/features/receipt-reading/reading-choice.repository.server'
import { recurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { tenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { usageChargeRepository } from '#/features/usage-charges/usage-charge.repository.server'
import { MAX_READING_BYTES } from '#/lib/receipt-reading'
import { AiError, type Ai, type ReadRequest } from '#/server/ai/ai'
import { sharedAllowance, userAllowance } from '#/server/ai/allowance'
import { rateLimit } from '#/server/db/schema'
import { createDb } from '#/server/platform/db.server'
import { consumeLimit } from '#/server/platform/limits.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { createR2Storage } from '#/server/platform/storage.server'
import { recordedChanges } from '#/test/changes'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { acceptChargeInvoice } from './accept.server'
import {
  correctionDefaults,
  correctionInput,
  type CorrectionValues,
} from './correction'
import { saveChargeInvoiceCorrections } from './corrections.server'
import { saveSummaryCorrections } from './summary-corrections.server'
import type { SaveSummaryInput } from './schemas'
import { readingRepository } from './reading.repository.server'
import { readChargeInvoice, rereadChargeInvoice } from './reading.server'
import { saveCorrectionsInput, type SaveCorrectionsInput } from './schemas'
import { hash, suggestChanges } from './suggest'
import {
  getChargeInvoice,
  getReadingOffer,
  loadFlat,
  type ChargeInvoiceDeps,
} from './view.server'

const db = createDb(env.DB)
const r2 = createR2Storage(env.FILES)

/** Annika's first reading of the day, in Finland 10:00 on 4 January 2027. */
const MORNING = new Date(Date.UTC(2027, 0, 4, 8, 0, 0))

let capture = createCaptureLogger()
let clock = MORNING
let flat = ''
let rantatie = ''
let requests: ReadRequest[] = []
let notified: RecordedChange[] = []
let pages = 1
let fails = false
/** Runs while the provider is reading: something that happens meanwhile. */
let meanwhile: (() => Promise<void>) | undefined
let answer: unknown = newYearAnswer()

function line(
  type: string,
  name: string,
  monthlyAmount: number | null,
  more: Record<string, unknown> = {},
) {
  return {
    type,
    name,
    premises: 'any',
    unit_price: null,
    basis: null,
    quantity: null,
    monthly_amount: monthlyAmount,
    ...more,
  }
}

/** The invoice of "A new year's charges". */
function newYearAnswer(lines?: unknown[], more: Record<string, unknown> = {}) {
  return {
    kind: 'charge_invoice',
    company: 'As Oy Koivupolku 7',
    unit: 'A 4',
    periods: [
      {
        start: '2026-07-01',
        end: '2027-06-30',
        monthly_total: 376.1,
        lines: lines ?? [
          line('maintenance', 'Hoitovastike', 228),
          line('financing', 'Pääomavastike 1', 93.1),
          line('water', 'Vesimaksu', 48, {
            unit_price: 24,
            quantity: 2,
            basis: 'person',
          }),
          line('telecom', 'Tietoliikenne', 7),
        ],
      },
    ],
    financing_treatment: {
      treatment: 'not_stated',
      decided: null,
      from: null,
      quote: null,
    },
    ...more,
  }
}

const provider: Ai = {
  ask: () => Promise.reject(new Error('These tests ask no question')),
  readDocument: async (request) => {
    requests.push(request)
    if (fails) {
      throw new AiError('unavailable', 'down')
    }
    await meanwhile?.()
    return {
      answer,
      pages: Math.min(pages, request.maxPages),
      model: 'test',
    }
  },
}

const recurring = recurringAmountRepository(db)
const usage = usageChargeRepository(db)
const readings = readingRepository(db)

function deps(
  userId = 'annika',
  more: Partial<ChargeInvoiceDeps> = {},
): ChargeInvoiceDeps {
  return {
    userId,
    db,
    sharing: sharingRepository(db),
    plans: planRepository(db),
    choice: readingChoiceRepository(db),
    readings,
    recurring,
    usage,
    tenancies: tenancyRepository(db),
    properties: propertyRepository(db),
    ownership: ownershipRepository(db),
    storage: r2,
    changes: changeRepository(db),
    notify: (change) => notified.push(change),
    ai: provider,
    consumeLimit: (key, rule, amount) =>
      consumeLimit(db, key, rule, clock, amount),
    log: capture.log,
    now: () => clock,
    ...more,
  }
}

const pdf = (size = 5000) => {
  const bytes = new Uint8Array(size)
  bytes.set(new TextEncoder().encode('%PDF-1.7\n'))
  return bytes
}

async function exec(sql: string, ...values: (string | number | null)[]) {
  await env.DB.prepare(sql)
    .bind(...values)
    .run()
}

/** A document of the flat with its file in storage. */
async function addDocument(
  id: string,
  kind = 'housing_company',
  options: {
    propertyId?: string
    size?: number
    category?: string
  } = {},
) {
  await exec(
    `INSERT INTO property_documents (id, property_id, kind, category, name, date, key, content_type, size, filename, uploaded_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, '2026-12-01', ?, 'application/pdf', ?, 'vastike.pdf', 'annika', 0, 0)`,
    id,
    options.propertyId ?? flat,
    kind,
    options.category ?? null,
    `Vastikkeet ${id}`,
    `attachments/${id}`,
    options.size ?? 5000,
  )
  await r2.put(`attachments/${id}`, pdf(), 'application/pdf')
}

/** The card of the document's reading; a test of it fails if there is none. */
/** Saves corrections of the reading as it is stored now. */
async function saveCurrent(
  input: Omit<SaveCorrectionsInput, 'version'>,
  userId = 'annika',
) {
  const stored = await readings.find(input.documentId)
  return saveChargeInvoiceCorrections(deps(userId), {
    ...input,
    version: hash(stored?.stored ?? ''),
  })
}

async function readCard(userId = 'annika') {
  const view = await getChargeInvoice(deps(userId), flat, 'doc')
  if (!view.ok || view.card !== 'read') {
    throw new Error('The document has no reading card')
  }
  return view
}

const countOf = async (key: string) =>
  (await db.select().from(rateLimit)).find((row) => row.key === key)?.count

const events = () => capture.lines.map((l) => l.event)

const periodsOf = async (kind: 'maintenance_charge') =>
  (await recurring.forProperty(flat)).amounts[kind]

beforeEach(async () => {
  capture = createCaptureLogger()
  clock = MORNING
  requests = []
  notified = []
  pages = 1
  fails = false
  meanwhile = undefined
  answer = newYearAnswer()
  await emptyTables(
    'rate_limit',
    'charge_invoice_names',
    'charge_invoice_readings',
    'property_changes',
    'property_documents',
    'usage_charge_exceptions',
    'usage_charge_amounts',
    'usage_charges',
    'recurring_amount_exceptions',
    'recurring_amounts',
    'financing_charges',
    'tenancy_occupants',
    'tenancies',
    'plus_subscriptions',
    'ownership_periods',
    'property_access',
    'properties',
    'user',
  )
  for (const name of ['annika', 'jussi', 'liisa', 'pekka']) {
    await addTestUser(name)
  }
  await grantPlus('annika')
  const address = (streetAddress: string) => ({
    streetAddress,
    postcode: '33100',
    city: 'Tampere',
    roomCount: 2 as const,
    floorArea: 485,
    housingCompanyName: 'As Oy Koivupolku 7',
    apartmentNumber: 'A 4',
  })
  flat = (
    await propertyRepository(db).create(
      'annika',
      address('Koivupolku 7 A 4'),
      MORNING,
      '2025-03-01',
    )
  ).id
  rantatie = (
    await propertyRepository(db).create(
      'pekka',
      address('Rantatie 15 C 21'),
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
  // The flat's charges of "A new year's charges".
  await recurring.setAmount({
    propertyId: flat,
    actorId: 'annika',
    kind: 'maintenance_charge',
    amount: 21400,
    from: '2026-01-01',
    latestStart: null,
  })
  await recurring.addFinancingCharge({
    propertyId: flat,
    actorId: 'annika',
    chargeId: 'putki',
    name: 'Putkiremontti',
    amount: 8600,
    from: '2025-03-01',
  })
  await usage.add({
    actorId: 'annika',
    propertyId: flat,
    kind: 'water',
    basis: 'per_occupant',
    description: null,
    amount: 2200,
    from: '2026-01-01',
  })
  await exec(
    `INSERT INTO tenancies (id, property_id, contract_type, contract_made, valid_from, due_day, created_by, created_at, updated_at)
     VALUES ('aino', ?, 'indefinite', '2025-02-01', '2025-03-01', 5, 'annika', 0, 0)`,
    flat,
  )
  await exec(
    `INSERT INTO tenancy_occupants (id, tenancy_id, persons, valid_from) VALUES ('o1', 'aino', 2, '2025-03-01')`,
  )
  await addDocument('doc')
})

describe('Reading a charge invoice', () => {
  test('Reading a document added earlier', async () => {
    const result = await readChargeInvoice(deps(), {
      propertyId: flat,
      documentId: 'doc',
    })

    expect(result).toMatchObject({
      ok: true,
      pages: 1,
      reading: { kind: 'charge_invoice', unit: 'A 4' },
    })
    expect(requests).toHaveLength(1)
    expect(requests[0]).toMatchObject({
      feature: 'charge_invoice',
      file: { contentType: 'application/pdf' },
    })
    expect((await readings.find('doc'))?.reading.periods[0].total).toBe(37610)
    expect(await countOf(userAllowance('annika').key)).toBe(1)
    expect(events()).toContain('charge_invoice.read')
  })

  test('A document is read once', async () => {
    const ask = () =>
      readChargeInvoice(deps(), { propertyId: flat, documentId: 'doc' })
    const first = await ask()
    const again = await ask()

    expect(again).toEqual(first)
    expect(requests).toHaveLength(1)
    expect(await countOf(userAllowance('annika').key)).toBe(1)
  })

  test('A lease is never read', async () => {
    await addDocument('lease', 'lease')

    expect(
      await readChargeInvoice(deps(), {
        propertyId: flat,
        documentId: 'lease',
      }),
    ).toEqual({ ok: false, reason: 'document_not_found' })
    expect(requests).toEqual([])
    expect(await countOf(userAllowance('annika').key)).toBeUndefined()
  })

  test('a document of another flat is not found', async () => {
    await addDocument('other', 'housing_company', { propertyId: rantatie })

    expect(
      await readChargeInvoice(deps(), {
        propertyId: flat,
        documentId: 'other',
      }),
    ).toEqual({ ok: false, reason: 'document_not_found' })
  })

  test('Only four pages were read: the pages are counted and stored', async () => {
    pages = 4

    await readChargeInvoice(deps(), { propertyId: flat, documentId: 'doc' })

    expect((await readings.find('doc'))?.pages).toBe(4)
    expect(await countOf(userAllowance('annika').key)).toBe(4)
  })

  test('AI off reads nothing', async () => {
    expect(
      await readChargeInvoice(deps('annika', { ai: undefined }), {
        propertyId: flat,
        documentId: 'doc',
      }),
    ).toEqual({ ok: false, reason: 'reading_unavailable' })
  })

  test('the log lines carry no amounts or names', async () => {
    await readChargeInvoice(deps(), { propertyId: flat, documentId: 'doc' })
    // Random ids are allowed in the log, and one can hold the digits 228.
    const text = JSON.stringify(capture.lines).replace(
      /[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g,
      'id',
    )

    for (const secret of [
      'Hoitovastike',
      'Tietoliikenne',
      'Koivupolku',
      '22800',
      '228',
    ]) {
      expect(text).not.toContain(secret)
    }
  })

  test('Reading a financial statement', async () => {
    answer = statementAnswer()

    expect(await readDoc()).toMatchObject({
      ok: true,
      reading: {
        kind: 'other',
        category: 'financial_statement',
        periods: [],
        treatment: { value: 'income_recognised', decided: 'decided' },
      },
    })

    const card = await readCard()
    expect(card.suggestion.changes).toEqual([])
    expect(card.treatment).toBeDefined()
  })

  test('A long paper is read from its first 12 pages', async () => {
    answer = statementAnswer({ category: 'meeting_invitation' })
    pages = 36

    const result = await readDoc()

    expect(requests[0]?.maxPages).toBe(12)
    // Twelve pages can take longer than a receipt's 20 s.
    expect(requests[0]?.timeoutMs).toBe(45_000)
    expect(result).toMatchObject({ ok: true, pages: 12 })
    expect(await readings.find('doc')).toMatchObject({
      pages: 12,
      pagesAsked: 12,
    })
    expect(await countOf(userAllowance('annika').key)).toBe(12)
  })

  test('A document of the kind Muu has no card', async () => {
    await addDocument('muu', 'other')

    expect(await readDoc('muu')).toEqual({
      ok: false,
      reason: 'document_not_found',
    })
    expect(requests).toEqual([])
    expect(await countOf(userAllowance('annika').key)).toBeUndefined()
  })
})

describe('The daily AI allowance', () => {
  test("The allowance caps a housing company paper's pages", async () => {
    await consumeLimit(
      db,
      userAllowance('annika').key,
      userAllowance('annika').rule,
      clock,
      17,
    )
    pages = 11

    await readChargeInvoice(deps(), { propertyId: flat, documentId: 'doc' })

    expect(requests.at(-1)?.maxPages).toBe(3)
    expect((await readings.find('doc'))?.pages).toBe(3)
    expect(await countOf(userAllowance('annika').key)).toBe(20)
  })
})

describe('Charge invoice reading comes with Kotivalo Plus', () => {
  const view = (userId = 'annika', documentId = 'doc', propertyId = flat) =>
    getChargeInvoice(deps(userId), propertyId, documentId)

  test('The server refuses a charge invoice on a flat no Plus covers', async () => {
    await addDocument('rannan', 'housing_company', { propertyId: rantatie })

    expect(
      await readChargeInvoice(deps('pekka'), {
        propertyId: rantatie,
        documentId: 'rannan',
      }),
    ).toEqual({ ok: false, reason: 'reading_not_available' })
    expect(requests).toEqual([])
    expect(await countOf(userAllowance('pekka').key)).toBeUndefined()
  })

  test('A member without recording rights is refused a reading', async () => {
    expect(
      await readChargeInvoice(deps('liisa'), {
        propertyId: flat,
        documentId: 'doc',
      }),
    ).toEqual({ ok: false, reason: 'sharing_owner_only' })
    expect(requests).toEqual([])
  })

  test('A member with recording rights reads a charge invoice', async () => {
    expect(
      await readChargeInvoice(deps('jussi'), {
        propertyId: flat,
        documentId: 'doc',
      }),
    ).toMatchObject({ ok: true })
  })

  test('A member without recording rights sees no card', async () => {
    expect(await view('liisa')).toEqual({ ok: true, card: 'none' })
  })

  test('A free user sees the Plus line', async () => {
    await addDocument('rannan', 'housing_company', { propertyId: rantatie })

    expect(await view('pekka', 'rannan', rantatie)).toEqual({
      ok: true,
      card: 'plus',
    })
  })

  test('No card when AI is off', async () => {
    expect(
      await getChargeInvoice(deps('annika', { ai: undefined }), flat, 'doc'),
    ).toEqual({ ok: true, card: 'none' })
  })
})

describe('What a charge invoice reading holds', () => {
  test('An unreadable answer stores nothing found', async () => {
    answer = { kind: 'something else' }

    const result = await readChargeInvoice(deps(), {
      propertyId: flat,
      documentId: 'doc',
    })

    expect(result).toMatchObject({
      ok: true,
      reading: { kind: 'other', periods: [] },
    })
    expect((await readings.find('doc'))?.reading.kind).toBe('other')
    expect((await readings.find('doc'))?.reading.treatment).toBeNull()
    expect((await readings.find('doc'))?.reading.category).toBeNull()
    expect(capture.lines).toContainEqual(
      expect.objectContaining({
        level: 'warn',
        event: 'charge_invoice.answer_invalid',
        propertyId: flat,
        documentId: 'doc',
      }),
    )
  })

  test('A reading from before the treatment has none', async () => {
    answer = newYearAnswer(undefined, {
      financing_treatment: {
        treatment: 'income',
        decided: true,
        from: null,
        quote: 'Yhtiökokous päätti, että rahoitusvastikkeet tuloutetaan.',
      },
    })
    await readChargeInvoice(deps(), { propertyId: flat, documentId: 'doc' })
    // As stored by change 1's code: the same JSON without the key.
    const stored = JSON.parse(
      (await readings.find('doc'))?.stored ?? '{}',
    ) as Record<string, unknown>
    delete stored.treatment
    await exec(
      `UPDATE charge_invoice_readings SET reading = ? WHERE document_id = 'doc'`,
      JSON.stringify(stored),
    )
    requests = []

    const view = await readCard()
    const again = await readChargeInvoice(deps(), {
      propertyId: flat,
      documentId: 'doc',
    })

    expect(view.treatment).toBeUndefined()
    expect(view.reading.treatment).toBeNull()
    expect(again).toMatchObject({ ok: true })
    expect(requests).toEqual([])
  })

  test('The reading goes with its document', async () => {
    await readChargeInvoice(deps(), { propertyId: flat, documentId: 'doc' })
    await exec(`DELETE FROM property_documents WHERE id = 'doc'`)

    expect(await readings.find('doc')).toBeUndefined()
  })
})

describe("When a charge invoice can't be read", () => {
  test('A charge invoice too large to read', async () => {
    await addDocument('big', 'housing_company', { size: MAX_READING_BYTES + 1 })
    let fetched = false
    const storage = {
      get: (key: string) => {
        fetched = true
        return r2.get(key)
      },
    }

    expect(
      await readChargeInvoice(
        deps('annika', { storage: { ...r2, ...storage } }),
        {
          propertyId: flat,
          documentId: 'big',
        },
      ),
    ).toEqual({ ok: false, reason: 'reading_file_too_large' })
    expect(fetched).toBe(false)
    expect(requests).toEqual([])
    expect(await countOf(userAllowance('annika').key)).toBeUndefined()
  })

  test('The provider fails on a charge invoice', async () => {
    fails = true

    expect(
      await readChargeInvoice(deps(), { propertyId: flat, documentId: 'doc' }),
    ).toEqual({ ok: false, reason: 'reading_unavailable' })
    expect(await readings.find('doc')).toBeUndefined()
  })

  test("The day's readings are used up on a charge invoice", async () => {
    await consumeLimit(
      db,
      userAllowance('annika').key,
      userAllowance('annika').rule,
      clock,
      20,
    )

    const result = await readChargeInvoice(deps(), {
      propertyId: flat,
      documentId: 'doc',
    })

    expect(result).toMatchObject({
      ok: false,
      reason: 'reading_limit_reached',
      availableAt: expect.any(String) as string,
    })
    expect(requests).toEqual([])
  })

  test('the cap of all users is used up', async () => {
    await consumeLimit(
      db,
      sharedAllowance.key,
      sharedAllowance.rule,
      clock,
      sharedAllowance.rule.max,
    )

    expect(
      await readChargeInvoice(deps(), { propertyId: flat, documentId: 'doc' }),
    ).toEqual({ ok: false, reason: 'reading_unavailable' })
  })
})

describe('The charge invoice card is offered', () => {
  const view = (userId = 'annika', documentId = 'doc', propertyId = flat) =>
    getChargeInvoice(deps(userId), propertyId, documentId)

  test('to those who may record on a flat Plus covers', async () => {
    expect(await view()).toEqual({
      ok: true,
      card: 'unread',
      readingOn: true,
      tooLarge: false,
    })
    expect(await view('jussi')).toMatchObject({ card: 'unread' })
  })

  test('A document of the kind Muu has no card', async () => {
    await addDocument('muu', 'other')

    expect(await view('annika', 'muu')).toEqual({ ok: true, card: 'none' })
  })

  test('with reading off, the card is the switch', async () => {
    await readingChoiceRepository(db).set('annika', false, MORNING)

    expect(await view()).toEqual({
      ok: true,
      card: 'unread',
      readingOn: false,
      tooLarge: false,
    })
  })

  test('a read document shows its suggestion', async () => {
    await readChargeInvoice(deps(), { propertyId: flat, documentId: 'doc' })

    const result = await readCard()

    expect(result.reviewed).toBe(false)
    expect(result.suggestion.changes).toHaveLength(4)
    expect(result.labels.financing).toEqual([
      { id: 'putki', name: 'Putkiremontti' },
    ])
  })

  test('another flat or a missing document is not found', async () => {
    expect(await view('annika', 'nope')).toEqual({
      ok: false,
      reason: 'document_not_found',
    })
    expect(await view('pekka')).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })
})

describe("Correcting a charge invoice's reading", () => {
  async function read() {
    await readChargeInvoice(deps(), { propertyId: flat, documentId: 'doc' })
  }
  const same = (count: number) =>
    Array.from({ length: count }, () => ({ amount: null, target: null }))
  const fix = (
    lines: { amount: number | null; target: string | null }[],
    start: string | null = null,
    userId = 'annika',
  ) =>
    saveCurrent(
      {
        propertyId: flat,
        documentId: 'doc',
        periods: [{ start, lines }],
      },
      userId,
    )

  test('Setting a missing start', async () => {
    answer = newYearAnswer(undefined)
    ;(answer as { periods: { start: string | null }[] }).periods[0].start = null
    await read()

    expect(await fix(same(4))).toEqual({
      ok: false,
      reason: 'charge_invoice_start_required',
    })
    expect(await fix(same(4), '2026-07')).toEqual({ ok: true })

    const stored = await readings.find('doc')
    expect(stored?.reading.periods[0].start).toBe('2026-07-01')
    expect(stored?.reviewedAt).toEqual(clock)
    expect(events()).toContain('charge_invoice.corrected')
  })

  test('A correction from a page opened before an accept is refused', async () => {
    await read()
    await fix([...same(3), { amount: null, target: 'new' }])
    const { version, suggestion } = await readCard()
    await acceptChargeInvoice(deps(), {
      propertyId: flat,
      documentId: 'doc',
      key: suggestion.key,
    })
    const accepted = await readings.find('doc')

    expect(
      await saveChargeInvoiceCorrections(deps(), {
        propertyId: flat,
        documentId: 'doc',
        version,
        periods: [
          { start: null, lines: [...same(3), { amount: null, target: 'new' }] },
        ],
      }),
    ).toEqual({ ok: false, reason: 'amount_changed' })
    expect(await readings.find('doc')).toEqual(accepted)
    expect((await readCard()).suggestion.changes).toEqual([])
  })

  test('Saving corrections keeps the stored treatment', async () => {
    answer = newYearAnswer(undefined, {
      kind: 'charge_notice',
      financing_treatment: {
        treatment: 'income',
        decided: true,
        from: null,
        quote: 'Yhtiökokous päätti, että rahoitusvastikkeet tuloutetaan.',
      },
    })
    await read()
    const stored = (await readings.find('doc'))?.reading.treatment

    expect(stored).toMatchObject({ value: 'income_recognised' })
    expect(await fix([{ amount: 23000, target: null }, ...same(3)])).toEqual({
      ok: true,
    })

    expect((await readings.find('doc'))?.reading.treatment).toEqual(stored)
  })

  test('A correction changes no charge', async () => {
    await read()

    expect(await fix([{ amount: 23000, target: null }, ...same(3)])).toEqual({
      ok: true,
    })

    expect((await periodsOf('maintenance_charge')).map((p) => p.value)).toEqual(
      [21400],
    )
    const view = await readCard()
    expect(view.reviewed).toBe(true)
    expect(view.suggestion.changes[0]).toMatchObject({
      type: 'amount',
      amount: 23000,
    })
  })

  test('a corrected amount of a per-occupant line changes its price per occupant', async () => {
    await read()

    await fix([...same(2), { amount: 5000, target: null }, ...same(1)])

    expect((await readCard()).suggestion.changes).toContainEqual(
      expect.objectContaining({
        type: 'amount',
        line: 2,
        amount: 2500,
        previous: 2200,
      }),
    )
  })

  test('a corrected amount without a quantity is divided by the occupants', async () => {
    answer = newYearAnswer([
      line('water', 'Vesimaksu', 41, { unit_price: 22, basis: 'person' }),
    ])
    await read()

    await fix([{ amount: 4800, target: null }])
    expect((await readCard()).suggestion.changes).toMatchObject([
      { type: 'amount', amount: 2400, previous: 2200 },
    ])

    // Two occupants can't share 48,01 € in whole cents.
    await fix([{ amount: 4801, target: null }])
    const { suggestion } = await readCard()
    expect(suggestion.changes).toEqual([])
    expect(suggestion.mentions).toContainEqual({
      type: 'amount_unknown',
      period: 0,
      line: 0,
    })
  })

  test('a corrected per-occupant line without a counterpart is still per occupant', async () => {
    await exec(`DELETE FROM usage_charges WHERE property_id = ?`, flat)
    await read()

    await fix([...same(2), { amount: 5000, target: null }, ...same(1)])

    expect((await readCard()).suggestion.changes).toContainEqual(
      expect.objectContaining({
        type: 'new_usage',
        kind: 'water',
        basis: 'per_occupant',
        amount: 2500,
      }),
    )
  })

  test('Leaving a line out', async () => {
    await read()

    await fix([...same(3), { amount: null, target: 'skip' }])

    const view = await readCard()
    expect(view.suggestion.changes.map((c) => c.type)).toEqual([
      'amount',
      'amount',
      'amount',
    ])
  })

  test('Choosing the charge of a line', async () => {
    await recurring.addFinancingCharge({
      propertyId: flat,
      actorId: 'annika',
      chargeId: 'hissi',
      name: 'Hissi',
      amount: 2400,
      from: '2025-03-01',
    })
    answer = newYearAnswer([
      line('financing', 'Pääomavastike 4', 45),
      line('financing', 'Pääomavastike 5', 26),
    ])
    ;(
      answer as { periods: { monthly_total: number }[] }
    ).periods[0].monthly_total = 71
    await read()
    const before = await readCard()
    expect(before.suggestion.blocking.map((p) => p.type)).toEqual([
      'needs_choice',
      'needs_choice',
    ])

    await fix([
      { amount: null, target: 'putki' },
      { amount: null, target: 'hissi' },
    ])

    const view = await readCard()
    expect(view.suggestion.blocking).toEqual([])
    expect(view.suggestion.changes).toMatchObject([
      { target: { id: 'putki' }, amount: 4500, previous: 8600 },
      { target: { id: 'hissi' }, amount: 2600, previous: 2400 },
    ])
  })

  test('saving again keeps the earlier choices', async () => {
    await recurring.addFinancingCharge({
      propertyId: flat,
      actorId: 'annika',
      chargeId: 'hissi',
      name: 'Hissi',
      amount: 2400,
      from: '2025-03-01',
    })
    answer = newYearAnswer([
      line('maintenance', 'Hoitovastike', 228),
      line('financing', 'Pääomavastike 4', 45),
      line('telecom', 'Tietoliikenne', 7),
    ])
    await read()
    /** Opens the page, changes the first period's lines and saves. */
    const save = async (
      change: (lines: CorrectionValues['periods'][number]['lines']) => void,
    ) => {
      const { reading, version, suggestion, labels } = await readCard()
      const initial = correctionDefaults(
        reading,
        suggestion.resolutions,
        labels,
      )
      const values = structuredClone(initial)
      change(values.periods[0].lines)
      return saveChargeInvoiceCorrections(
        deps(),
        saveCorrectionsInput.parse(
          correctionInput(
            { propertyId: flat, documentId: 'doc', version },
            reading,
            values,
            initial,
          ),
        ),
      )
    }

    expect(
      await save((lines) => {
        lines[1].target = 'putki'
        lines[2].target = 'skip'
      }),
    ).toEqual({ ok: true })
    expect(
      await save((lines) => {
        lines[0].amount = '230,00'
      }),
    ).toEqual({ ok: true })

    const { suggestion } = await readCard()
    expect(suggestion.blocking).toEqual([])
    expect(suggestion.changes).toMatchObject([
      { target: { type: 'maintenance' }, amount: 23000 },
      { target: { id: 'putki' }, amount: 4500 },
    ])
    expect(suggestion.changes).toHaveLength(2)
  })

  test('A checked sum allows accepting', async () => {
    answer = newYearAnswer([
      line('maintenance', 'Hoitovastike', 228),
      line('financing', 'Pääomavastike 1', 93.1),
    ])
    await read()
    const before = await readCard()
    expect(before.suggestion.blocking.map((p) => p.type)).toEqual([
      'total_differs',
    ])

    await fix(same(2))

    const view = await readCard()
    expect(view.suggestion.blocking).toEqual([])
    expect(view.suggestion.warnings.map((p) => p.type)).toEqual([
      'total_differs',
    ])
  })

  test('a target that does not fit the line, or a stale shape, is refused', async () => {
    await read()

    // A financing line can't be set to the maintenance charge.
    expect(
      await fix([
        { amount: null, target: null },
        { amount: null, target: 'maintenance' },
        ...same(2),
      ]),
    ).toEqual({ ok: false, reason: 'amount_changed' })
    // One line too few.
    expect(await fix(same(3))).toEqual({ ok: false, reason: 'amount_changed' })
    expect((await readings.find('doc'))?.reviewedAt).toBeNull()
  })

  test("a member without recording rights can't correct", async () => {
    await read()

    expect(await fix(same(4), null, 'liisa')).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
  })
})

describe('The financing charge treatment from a document', () => {
  test('Accepting the charges leaves the treatment', async () => {
    answer = newYearAnswer(undefined, {
      financing_treatment: {
        treatment: 'income',
        decided: true,
        from: null,
        quote: 'Yhtiökokous päätti, että rahoitusvastikkeet tuloutetaan.',
      },
    })
    await readChargeInvoice(deps(), { propertyId: flat, documentId: 'doc' })
    const { suggestion } = await readCard()
    expect(suggestion.changes.length).toBeGreaterThan(0)

    expect(
      await acceptChargeInvoice(deps(), {
        propertyId: flat,
        documentId: 'doc',
        key: suggestion.key,
      }),
    ).toMatchObject({ ok: true })

    expect((await recurring.forProperty(flat)).treatments).toEqual([])
    expect((await readCard()).treatment).toMatchObject({
      status: 'set',
      treatment: 'income_recognised',
    })
  })
})

describe("Accepting a charge invoice's changes", () => {
  async function suggestionKey() {
    await readChargeInvoice(deps(), { propertyId: flat, documentId: 'doc' })
    const view = await getChargeInvoice(deps(), flat, 'doc')
    if (!view.ok || view.card !== 'read') {
      throw new Error('no reading')
    }
    return view.suggestion.key
  }
  const accept = (
    key: string,
    userId = 'annika',
    more: Partial<ChargeInvoiceDeps> = {},
  ) =>
    acceptChargeInvoice(deps(userId, more), {
      propertyId: flat,
      documentId: 'doc',
      key,
    })

  test("Accepting a new year's charges", async () => {
    const key = await suggestionKey()

    expect(await accept(key)).toEqual({ ok: true, changes: 4, missed: 0 })

    expect((await periodsOf('maintenance_charge')).map((p) => p.value)).toEqual(
      [21400, 22800],
    )
    const stored = await recurring.forProperty(flat)
    expect(stored.financingCharges[0].periods.map((p) => p.value)).toEqual([
      8600, 9310,
    ])
    const charges = await usage.forProperty(flat)
    expect(charges.find((c) => c.kind === 'water')?.periods).toMatchObject([
      { value: 2200, validTo: '2026-06-30' },
      { value: 2400, validFrom: '2026-07-01' },
    ])
    expect(charges.find((c) => c.kind === 'other')).toMatchObject({
      description: 'Tietoliikenne',
      basis: 'fixed',
      periods: [{ value: 700, validFrom: '2026-07-01' }],
    })
    // The card computed again says the charges are up to date.
    const view = await readCard()
    expect(view.suggestion.changes).toEqual([])
  })

  test('Accepting is one change in the history', async () => {
    await exec(
      `INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'pekka', 'owner', 0)`,
      flat,
    )
    const key = await suggestionKey()

    await accept(key)

    expect(
      (await recordedChanges(flat)).filter(([kind]) =>
        kind.startsWith('charge_invoice'),
      ),
    ).toEqual([['charge_invoice.accepted', 'doc', 'annika']])
    expect(notified).toHaveLength(1)
    expect(notified[0]).toMatchObject({
      propertyId: flat,
      actorId: 'annika',
      kind: 'charge_invoice.accepted',
    })
  })

  test('the accept logs the counts and no amounts or names', async () => {
    const key = await suggestionKey()
    await accept(key)

    expect(capture.lines).toContainEqual(
      expect.objectContaining({
        event: 'charge_invoice.accepted',
        propertyId: flat,
        changes: 4,
      }),
    )
    const text = JSON.stringify(capture.lines)
    for (const secret of [
      'Hoitovastike',
      'Tietoliikenne',
      'Putkiremontti',
      '22800',
    ]) {
      expect(text).not.toContain(secret)
    }
  })

  test('A changed suggestion is refused', async () => {
    const key = await suggestionKey()
    await recurring.setAmount({
      propertyId: flat,
      actorId: 'annika',
      kind: 'maintenance_charge',
      amount: 22800,
      from: '2026-07-01',
      latestStart: '2026-01-01',
    })

    expect(await accept(key)).toEqual({
      ok: false,
      reason: 'charge_invoice_changed',
    })

    expect((await periodsOf('maintenance_charge')).map((p) => p.value)).toEqual(
      [21400, 22800],
    )
    expect(
      (await usage.forProperty(flat)).filter((c) => c.kind === 'other'),
    ).toEqual([])
    const view = await readCard()
    expect(view.suggestion.changes).toHaveLength(3)
  })

  test('A blocked suggestion is refused by the server', async () => {
    await recurring.addFinancingCharge({
      propertyId: flat,
      actorId: 'annika',
      chargeId: 'hissi',
      name: 'Hissi',
      amount: 2400,
      from: '2025-03-01',
    })
    answer = newYearAnswer(
      [
        line('financing', 'Pääomavastike 4', 45),
        line('financing', 'Pääomavastike 5', 26),
      ],
      {},
    )
    ;(
      answer as { periods: { monthly_total: number }[] }
    ).periods[0].monthly_total = 71
    const key = await suggestionKey()

    expect(await accept(key)).toEqual({
      ok: false,
      reason: 'charge_invoice_blocked',
    })
    expect(
      (await recurring.forProperty(flat)).financingCharges[0].periods,
    ).toHaveLength(1)
  })

  test("A member without recording rights can't accept", async () => {
    const key = await suggestionKey()

    expect(await accept(key, 'liisa')).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect((await periodsOf('maintenance_charge')).map((p) => p.value)).toEqual(
      [21400],
    )
  })

  test('a member with recording rights can accept', async () => {
    const key = await suggestionKey()

    expect(await accept(key, 'jussi')).toMatchObject({ ok: true, changes: 4 })
  })

  test('a guard that misses stores the rest', async () => {
    const key = await suggestionKey()
    // Another owner changed the water charge between the read and the batch.
    const stale = {
      ...usage,
      amountChange: (write: Parameters<typeof usage.amountChange>[0]) =>
        usage.amountChange({ ...write, latestStart: '2000-01-01' }),
    }

    expect(await accept(key, 'annika', { usage: stale })).toEqual({
      ok: true,
      changes: 3,
      missed: 1,
    })

    expect((await periodsOf('maintenance_charge')).map((p) => p.value)).toEqual(
      [21400, 22800],
    )
    const water = (await usage.forProperty(flat)).find(
      (c) => c.kind === 'water',
    )
    expect(water?.periods).toHaveLength(1)
    expect(
      (await recordedChanges(flat)).filter(
        ([kind]) => kind === 'charge_invoice.accepted',
      ),
    ).toHaveLength(1)
  })

  test('when every guard misses, nothing is recorded', async () => {
    // No new charge in this invoice: every change is a guarded amount.
    answer = newYearAnswer([
      line('maintenance', 'Hoitovastike', 228),
      line('financing', 'Pääomavastike 1', 93.1),
      line('water', 'Vesimaksu', 48, { unit_price: 24, quantity: 2 }),
    ])
    ;(
      answer as { periods: { monthly_total: number }[] }
    ).periods[0].monthly_total = 369.1
    const key = await suggestionKey()
    const staleRecurring = {
      ...recurring,
      amountChange: (write: Parameters<typeof recurring.amountChange>[0]) =>
        recurring.amountChange({ ...write, latestStart: '2000-01-01' }),
    }
    const staleUsage = {
      ...usage,
      amountChange: (write: Parameters<typeof usage.amountChange>[0]) =>
        usage.amountChange({ ...write, latestStart: '2000-01-01' }),
    }

    expect(
      await accept(key, 'annika', {
        recurring: staleRecurring,
        usage: staleUsage,
      }),
    ).toEqual({ ok: false, reason: 'amount_changed' })

    expect(await recordedChanges(flat)).toEqual([])
    expect((await periodsOf('maintenance_charge')).map((p) => p.value)).toEqual(
      [21400],
    )
  })

  test('A remembered name matches the next invoice', async () => {
    await recurring.addFinancingCharge({
      propertyId: flat,
      actorId: 'annika',
      chargeId: 'hissi',
      name: 'Hissi',
      amount: 2400,
      from: '2025-03-01',
    })
    answer = newYearAnswer([
      line('financing', 'Pääomavastike 4', 45),
      line('financing', 'Pääomavastike 5', 26),
    ])
    ;(
      answer as { periods: { monthly_total: number }[] }
    ).periods[0].monthly_total = 71
    await readChargeInvoice(deps(), { propertyId: flat, documentId: 'doc' })
    await saveCurrent({
      propertyId: flat,
      documentId: 'doc',
      periods: [
        {
          start: null,
          lines: [
            { amount: null, target: 'putki' },
            { amount: null, target: 'hissi' },
          ],
        },
      ],
    })
    const view = await getChargeInvoice(deps(), flat, 'doc')
    if (!view.ok || view.card !== 'read') {
      throw new Error('no reading')
    }
    await accept(view.suggestion.key)

    expect(await readings.names.forProperty(flat)).toEqual(
      expect.arrayContaining([
        { name: '4', financingChargeId: 'putki', usageChargeId: null },
        { name: '5', financingChargeId: 'hissi', usageChargeId: null },
      ]),
    )
    // The next invoice's lines are matched by the remembered names.
    const loaded = await loadFlat(deps(), flat)
    const next = suggestChanges(
      {
        version: 1,
        kind: 'charge_invoice',
        category: 'charges',
        company: 'As Oy Koivupolku 7',
        unit: 'A 4',
        periods: [
          {
            start: '2027-07-01',
            end: null,
            total: null,
            lines: [
              {
                type: 'financing',
                name: 'Pääomavastike 4',
                amount: 4700,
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
      },
      loaded?.flat ?? (undefined as never),
      { reviewed: false },
    )
    expect(next.changes).toMatchObject([
      { target: { id: 'putki' }, amount: 4700 },
    ])
  })

  describe('a new charge after an accept', () => {
    const total = (amount: number) => {
      ;(answer as { periods: { monthly_total: number }[] }).periods.forEach(
        (p) => {
          p.monthly_total = amount
        },
      )
    }
    const chargesOf = async (kind: string) =>
      (await usage.forProperty(flat)).filter((c) => c.kind === kind)

    /** Accepts what the card suggests and expects nothing left to accept. */
    async function acceptAll() {
      const { suggestion } = await readCard()
      expect(suggestion.blocking).toEqual([])
      const count = suggestion.changes.length
      expect(await accept(suggestion.key)).toEqual({
        ok: true,
        changes: count,
        missed: 0,
      })
      const after = (await readCard()).suggestion
      expect(after.changes).toEqual([])
      expect(after.blocking).toEqual([])
    }

    test('An accepted new charge stays matched to its line', async () => {
      await usage.add({
        actorId: 'annika',
        propertyId: flat,
        kind: 'parking',
        basis: 'fixed',
        description: null,
        amount: 1000,
        from: '2026-01-01',
      })
      answer = newYearAnswer([
        line('parking', 'Autopaikka', 15),
        line('financing', 'Pääomavastike 2', 40),
      ])
      total(55)
      await readChargeInvoice(deps(), { propertyId: flat, documentId: 'doc' })
      await saveCurrent({
        propertyId: flat,
        documentId: 'doc',
        periods: [
          {
            start: null,
            lines: [
              { amount: null, target: 'new' },
              { amount: null, target: 'new' },
            ],
          },
        ],
      })

      await acceptAll()

      expect(
        (await chargesOf('parking')).map((c) => c.periods[0].value).sort(),
      ).toEqual([1000, 1500])
      expect((await recurring.forProperty(flat)).financingCharges).toHaveLength(
        2,
      )
    })

    test('stays matched in both periods of an invoice', async () => {
      await exec(`DELETE FROM usage_charges WHERE property_id = ?`, flat)
      const lines = (cold: number, hot: number) => [
        line('water', 'Kylmä vesi', cold),
        line('water', 'Lämmin vesi', hot),
      ]
      answer = newYearAnswer(lines(10, 20))
      const { periods } = answer as { periods: Record<string, unknown>[] }
      periods[0].end = '2026-12-31'
      periods[0].monthly_total = 30
      periods.push({
        start: '2027-01-01',
        end: '2027-06-30',
        monthly_total: 34,
        lines: lines(12, 22),
      })
      await readChargeInvoice(deps(), { propertyId: flat, documentId: 'doc' })
      const chosen = {
        start: null,
        lines: [
          { amount: null, target: 'new' },
          { amount: null, target: 'new' },
        ],
      }
      await saveCurrent({
        propertyId: flat,
        documentId: 'doc',
        periods: [chosen, chosen],
      })

      await acceptAll()

      expect(
        (await chargesOf('water'))
          .map((c) => c.periods.map((p) => p.value))
          .sort((a, b) => a[0] - b[0]),
      ).toEqual([
        [1000, 1200],
        [2000, 2200],
      ])
    })

    test('stays matched when two lines were new without a choice', async () => {
      await exec(`DELETE FROM usage_charges WHERE property_id = ?`, flat)
      answer = newYearAnswer([
        line('water', 'Kylmä vesi', 10),
        line('water', 'Lämmin vesi', 20),
        line('telecom', 'Tietoliikenne', 7),
        line('telecom', 'Tietoliikenne', 8),
      ])
      total(45)
      await readChargeInvoice(deps(), { propertyId: flat, documentId: 'doc' })

      await acceptAll()

      expect(await chargesOf('water')).toHaveLength(2)
      expect(await chargesOf('other')).toHaveLength(2)
    })
  })

  test('A new charge is created once when two accept at the same moment', async () => {
    // Two new charges: a usage charge and a financing charge.
    answer = newYearAnswer([
      line('maintenance', 'Hoitovastike', 228),
      line('financing', 'Pääomavastike 2', 40),
      line('telecom', 'Tietoliikenne', 7),
    ])
    ;(
      answer as { periods: { monthly_total: number }[] }
    ).periods[0].monthly_total = 275
    await readChargeInvoice(deps(), { propertyId: flat, documentId: 'doc' })
    await saveCurrent({
      propertyId: flat,
      documentId: 'doc',
      periods: [
        {
          start: null,
          lines: [
            { amount: null, target: null },
            { amount: null, target: 'new' },
            { amount: null, target: null },
          ],
        },
      ],
    })
    const { key } = (await readCard()).suggestion

    // Both have checked the suggestion before either one writes.
    const waiting: (() => void)[] = []
    const batch = async (...args: Parameters<typeof db.batch>) => {
      await new Promise<void>((resolve) => {
        waiting.push(resolve)
        if (waiting.length === 2) {
          waiting.forEach((go) => {
            go()
          })
        }
      })
      return db.batch(...args)
    }
    const held = Object.create(db, { batch: { value: batch } }) as typeof db

    const results = await Promise.all([
      accept(key, 'annika', { db: held }),
      accept(key, 'jussi', { db: held }),
    ])

    expect(results).toContainEqual({ ok: true, changes: 3, missed: 0 })
    expect(results).toContainEqual({ ok: false, reason: 'amount_changed' })
    expect(
      (await usage.forProperty(flat)).filter((c) => c.kind === 'other'),
    ).toHaveLength(1)
    expect((await recurring.forProperty(flat)).financingCharges).toHaveLength(2)
    expect((await readCard()).suggestion.changes).toEqual([])
  })

  test('a correction saved meanwhile leaves the new charges out', async () => {
    const key = await suggestionKey()
    const meanwhile = {
      ...readings,
      find: async (documentId: string) => {
        const found = await readings.find(documentId)
        await saveCurrent({
          propertyId: flat,
          documentId,
          periods: [
            {
              start: null,
              lines: [
                { amount: null, target: null },
                { amount: null, target: null },
                { amount: null, target: null },
                { amount: null, target: 'skip' },
              ],
            },
          ],
        })
        return found
      },
    }

    expect(await accept(key, 'annika', { readings: meanwhile })).toEqual({
      ok: true,
      changes: 3,
      missed: 1,
    })

    expect(
      (await usage.forProperty(flat)).filter((c) => c.kind === 'other'),
    ).toEqual([])
    // The correction is kept, with no target to a charge that isn't there.
    expect(
      (await readings.find('doc'))?.reading.periods[0].lines[3].target,
    ).toBe('skip')
  })

  test('an accept of a document without a reading is not found', async () => {
    expect(await accept('x')).toEqual({
      ok: false,
      reason: 'document_not_found',
    })
  })
})

describe('Choosing whether charge invoices are read', () => {
  const offer = (userId = 'annika', more: Partial<ChargeInvoiceDeps> = {}) =>
    getReadingOffer(deps(userId, more), flat)

  test('The switch is on the add form for a charge invoice', async () => {
    expect(await offer()).toEqual({ offered: true, on: true })
    expect(await offer('jussi')).toEqual({ offered: true, on: true })
  })

  test('The server refuses a charge invoice reading that was turned off', async () => {
    await readingChoiceRepository(db).set('annika', false, MORNING)

    expect(
      await readChargeInvoice(deps(), { propertyId: flat, documentId: 'doc' }),
    ).toEqual({ ok: false, reason: 'reading_not_available' })
    expect(requests).toEqual([])
    expect(await countOf(userAllowance('annika').key)).toBeUndefined()
  })

  test('Turning reading off on the add form', async () => {
    await readingChoiceRepository(db).set('annika', false, MORNING)

    expect(await offer()).toEqual({ offered: true, on: false })
  })

  test('no switch without Plus, rights or AI', async () => {
    const none = { offered: false, on: false }
    expect(await offer('liisa')).toEqual(none)
    expect(await offer('annika', { ai: undefined })).toEqual(none)
    expect(await getReadingOffer(deps('pekka'), rantatie)).toEqual(none)
  })
})

describe("Recording a flat's changes", () => {
  test('Accepting a charge invoice is one change', async () => {
    await readChargeInvoice(deps(), { propertyId: flat, documentId: 'doc' })
    const { suggestion } = await readCard()
    // Three new amounts and a new usage charge.
    expect(suggestion.changes.map((change) => change.type)).toEqual([
      'amount',
      'amount',
      'amount',
      'new_usage',
    ])

    await acceptChargeInvoice(deps(), {
      propertyId: flat,
      documentId: 'doc',
      key: suggestion.key,
    })

    expect(await recordedChanges(flat)).toEqual([
      ['charge_invoice.accepted', 'doc', 'annika'],
    ])
  })
})

/** The statement's answer: no charges, a treatment from a sentence about them. */
function statementAnswer(more: Record<string, unknown> = {}) {
  return {
    kind: 'other',
    category: 'financial_statement',
    company: 'As Oy Koivupolku 7',
    unit: null,
    periods: [],
    financing_treatment: {
      treatment: 'income',
      decided: true,
      from: null,
      quote: 'Rahoitusvastikkeet on tuloutettu.',
    },
    ...more,
  }
}

const readDoc = (id = 'doc') =>
  readChargeInvoice(deps(), { propertyId: flat, documentId: id })
const rereadDoc = (id = 'doc') =>
  rereadChargeInvoice(deps(), { propertyId: flat, documentId: id })

const categoryOf = async (id = 'doc') =>
  (
    await env.DB.prepare('SELECT category FROM property_documents WHERE id = ?')
      .bind(id)
      .first<{ category: string | null }>()
  )?.category

describe("A housing company paper's category", () => {
  test('The reading fills in an empty category', async () => {
    answer = statementAnswer({ category: 'notice' })

    await readDoc()

    expect(await categoryOf()).toBe('notice')
    // Not a change of the flat: nothing is recorded for it.
    expect(
      (
        await env.DB.prepare(
          'SELECT COUNT(*) AS n FROM property_changes',
        ).first<{
          n: number
        }>()
      )?.n,
    ).toBe(0)
    expect(notified).toEqual([])
  })

  test("The reading doesn't replace the user's category", async () => {
    await addDocument('minutes', 'housing_company', { category: 'minutes' })
    answer = statementAnswer({ category: 'notice' })

    await readDoc('minutes')

    expect(await categoryOf('minutes')).toBe('minutes')
    expect((await readings.find('minutes'))?.reading.category).toBe('notice')
  })

  test('A reading without a category leaves it empty', async () => {
    answer = statementAnswer({ category: null })

    await readDoc()

    expect(await categoryOf()).toBeNull()
  })

  test('A category the user sets while the file is read is kept', async () => {
    answer = statementAnswer({ category: 'notice' })
    meanwhile = () =>
      exec(
        "UPDATE property_documents SET category = 'minutes' WHERE id = 'doc'",
      )

    await readDoc()

    expect(await categoryOf()).toBe('minutes')
  })

  test('the log line names the category and no value read from the file', async () => {
    answer = statementAnswer({ category: 'notice' })

    await readDoc()

    const line = capture.lines.find((l) => l.event === 'charge_invoice.read')
    expect(line).toMatchObject({
      propertyId: flat,
      documentId: 'doc',
      pages: 1,
      category: 'notice',
    })
    expect(JSON.stringify(capture.lines)).not.toContain('tuloutettu')
    expect(JSON.stringify(capture.lines)).not.toContain('Koivupolku 7')
  })
})

describe('What a housing company paper fills in', () => {
  test('A paper read from its card keeps its name', async () => {
    await addDocument('liite')
    await exec(
      "UPDATE property_documents SET name = 'Liite 1', date = '2026-06-02' WHERE id = 'liite'",
    )
    answer = statementAnswer({
      name: 'Tilinpäätös 2025',
      date: '2026-03-01',
      about_date: null,
    })

    await readDoc('liite')

    const details = await documentRepository(db).findDetails('liite')
    expect(details).toMatchObject({ name: 'Liite 1', date: '2026-06-02' })
    expect((await readings.find('liite'))?.reading.category).toBe(
      'financial_statement',
    )
  })
})

describe('Reading a housing company paper again', () => {
  /** The allowance has 3 pages left: an invitation of 11 pages is cut at 3. */
  async function readCut(more: Record<string, unknown> = {}) {
    answer = statementAnswer({ category: 'meeting_invitation', ...more })
    await consumeLimit(
      db,
      userAllowance('annika').key,
      userAllowance('annika').rule,
      clock,
      17,
    )
    pages = 11
    await readDoc()
  }

  const tomorrow = () => {
    clock = new Date(MORNING.getTime() + 25 * 60 * 60 * 1000)
  }

  test('A paper with a corrected summary is not read again', async () => {
    await readCut({
      summary: [{ text: 'Vanha kohta', status: 'info', page: 1 }],
      dates: [],
    })
    expect(await readCard()).toMatchObject({ canReadAgain: true })
    await saveSummaryCorrections(deps(), {
      propertyId: flat,
      documentId: 'doc',
      version: hash((await readings.find('doc'))?.stored ?? ''),
      points: [{ index: 0, text: 'Korjattu kohta', status: 'info' }],
      dates: [],
    })
    tomorrow()
    requests = []

    const view = await readCard()
    const result = await rereadDoc()

    expect(view.canReadAgain).toBe(false)
    expect(result).toMatchObject({ ok: false })
    expect(requests).toEqual([])
    expect((await readings.find('doc'))?.reading.summary?.[0].text).toBe(
      'Korjattu kohta',
    )
  })

  test('The allowance cuts a reading short', async () => {
    await readCut()

    expect(requests[0]?.maxPages).toBe(3)
    expect(await readings.find('doc')).toMatchObject({
      pages: 3,
      pagesAsked: 3,
    })
    expect(await readCard()).toMatchObject({
      pages: 3,
      pagesAsked: 3,
      canReadAgain: true,
    })
  })

  test('Reading again the next day', async () => {
    await readCut()
    tomorrow()

    const result = await rereadDoc()

    expect(requests[1]?.maxPages).toBe(12)
    expect(result).toMatchObject({ ok: true, pages: 11 })
    expect(await readings.find('doc')).toMatchObject({
      pages: 11,
      pagesAsked: 12,
      reviewedAt: null,
    })
    expect(await readCard()).toMatchObject({ canReadAgain: false })
    expect(capture.lines).toContainEqual(
      expect.objectContaining({
        event: 'charge_invoice.read',
        again: true,
        pages: 11,
      }),
    )
  })

  test('Reading again keeps the document category', async () => {
    await readCut()
    await exec(
      "UPDATE property_documents SET category = 'notice' WHERE id = 'doc'",
    )
    tomorrow()

    await rereadDoc()

    expect(await categoryOf()).toBe('notice')
  })

  test('A corrected reading is not read again', async () => {
    await readCut({ kind: 'charge_invoice' })
    await saveCurrent({
      propertyId: flat,
      documentId: 'doc',
      start: null,
      periods: [],
    } as unknown as Omit<SaveCorrectionsInput, 'version'>)
    expect((await readings.find('doc'))?.reviewedAt).not.toBeNull()
    tomorrow()
    const asked = requests.length
    const counted = await countOf(userAllowance('annika').key)

    expect(await rereadDoc()).toEqual({
      ok: false,
      reason: 'charge_invoice_changed',
    })
    expect(requests).toHaveLength(asked)
    expect(await countOf(userAllowance('annika').key)).toBe(counted)
    expect(await readCard()).toMatchObject({ canReadAgain: false })
  })

  test('A reading that created a charge is not read again', async () => {
    await consumeLimit(
      db,
      userAllowance('annika').key,
      userAllowance('annika').rule,
      clock,
      17,
    )
    pages = 11
    await readDoc()
    const { suggestion } = await readCard()
    expect(
      await acceptChargeInvoice(deps(), {
        propertyId: flat,
        documentId: 'doc',
        key: suggestion.key,
      }),
    ).toMatchObject({ ok: true })
    tomorrow()
    const asked = requests.length

    expect(await rereadDoc()).toEqual({
      ok: false,
      reason: 'charge_invoice_changed',
    })
    expect(requests).toHaveLength(asked)
    expect((await readCard()).canReadAgain).toBe(false)
  })

  test('A full reading is not read again', async () => {
    answer = statementAnswer({ category: 'meeting_invitation' })
    pages = 36
    await readDoc()
    const counted = await countOf(userAllowance('annika').key)

    expect(await rereadDoc()).toMatchObject({ ok: true, pages: 12 })
    expect(requests).toHaveLength(1)
    expect(await countOf(userAllowance('annika').key)).toBe(counted)
  })

  test('A short file is not read again', async () => {
    answer = statementAnswer()
    pages = 3
    await readDoc()

    expect(await rereadDoc()).toMatchObject({ ok: true, pages: 3 })
    expect(requests).toHaveLength(1)
  })

  test('The allowance cuts a second reading short as well', async () => {
    await readCut()
    // Tomorrow 15 pages are used; 5 are left for the invitation's 11.
    tomorrow()
    await consumeLimit(
      db,
      userAllowance('annika').key,
      userAllowance('annika').rule,
      clock,
      15,
    )

    await rereadDoc()

    expect(requests[1]?.maxPages).toBe(5)
    expect(await readings.find('doc')).toMatchObject({
      pages: 5,
      pagesAsked: 5,
    })
    expect(await readCard()).toMatchObject({ canReadAgain: true })
  })

  test('A reading changed while the file is read wins', async () => {
    await readCut()
    tomorrow()
    meanwhile = async () => {
      await exec(
        "UPDATE charge_invoice_readings SET updated_at = updated_at + 1 WHERE document_id = 'doc'",
      )
    }

    expect(await rereadDoc()).toEqual({
      ok: false,
      reason: 'charge_invoice_changed',
    })
    expect((await readings.find('doc'))?.pages).toBe(3)
  })

  test('a reading again of a document without a reading reads it', async () => {
    expect(await rereadDoc()).toMatchObject({ ok: true })
    expect(requests).toHaveLength(1)
  })

  test('a lease is not read again', async () => {
    await addDocument('lease', 'lease')

    expect(await rereadDoc('lease')).toEqual({
      ok: false,
      reason: 'document_not_found',
    })
  })
})

describe("A housing company paper's summary", () => {
  const summaryAnswer = (more: Record<string, unknown> = {}) =>
    newYearAnswer(undefined, {
      summary: [
        {
          text: 'Lukitus uusitaan Abloy Easy -avaimilla.',
          status: 'decided',
          page: 1,
        },
      ],
      dates: [
        {
          date: '2027-02-03',
          time: '08:00',
          what: 'Huoneisto-ovien kuntotarkastus',
          page: 1,
        },
      ],
      ...more,
    })

  test('A paper read from its card stores its summary and dates', async () => {
    answer = summaryAnswer()

    await readDoc()

    const stored = await readings.find('doc')
    expect(stored?.reading.summary).toEqual([
      {
        text: 'Lukitus uusitaan Abloy Easy -avaimilla.',
        status: 'decided',
        page: 1,
      },
    ])
    expect(stored?.reading.dates).toEqual([
      {
        date: '2027-02-03',
        time: '08:00',
        what: 'Huoneisto-ovien kuntotarkastus',
        page: 1,
      },
    ])
    expect((await readCard()).reading.summary).toHaveLength(1)
  })

  test('A reading from before the summary has none', async () => {
    answer = summaryAnswer()
    await readDoc()
    const stored = JSON.parse(
      (await readings.find('doc'))?.stored ?? '{}',
    ) as Record<string, unknown>
    delete stored.summary
    delete stored.dates
    await exec(
      `UPDATE charge_invoice_readings SET reading = ? WHERE document_id = 'doc'`,
      JSON.stringify(stored),
    )
    requests = []

    const view = await readCard()
    const again = await readDoc()

    expect(view.reading.summary).toBeNull()
    expect(view.reading.dates).toBeNull()
    expect(view.canReadAgain).toBe(false)
    expect(again).toMatchObject({ ok: true })
    expect(requests).toEqual([])
  })

  test('A paper read again gets the new reading’s summary', async () => {
    answer = statementAnswer({
      category: 'meeting_invitation',
      summary: [{ text: 'Vanha kohta', status: 'info', page: 1 }],
      dates: [],
    })
    await consumeLimit(
      db,
      userAllowance('annika').key,
      userAllowance('annika').rule,
      clock,
      17,
    )
    pages = 11
    await readDoc()
    clock = new Date(MORNING.getTime() + 25 * 60 * 60 * 1000)
    answer = statementAnswer({
      category: 'meeting_invitation',
      summary: [{ text: 'Uusi kohta', status: 'proposed', page: 2 }],
      dates: [],
    })

    await rereadDoc()

    expect((await readings.find('doc'))?.reading.summary).toEqual([
      { text: 'Uusi kohta', status: 'proposed', page: 2 },
    ])
  })

  test('A saved correction and an accepted change keep the summary', async () => {
    answer = summaryAnswer()
    await readDoc()
    const same = Array.from({ length: 4 }, () => ({
      amount: null,
      target: null,
    }))

    await saveCurrent({
      propertyId: flat,
      documentId: 'doc',
      periods: [{ start: null, lines: same }],
    })
    const view = await readCard()
    await acceptChargeInvoice(deps(), {
      propertyId: flat,
      documentId: 'doc',
      key: view.suggestion.key,
    })

    const after = (await readings.find('doc'))?.reading
    expect(after?.summary?.map((point) => point.text)).toEqual([
      'Lukitus uusitaan Abloy Easy -avaimilla.',
    ])
    expect(after?.dates).toHaveLength(1)
  })

  test('A summary of the wrong shape stores the charges', async () => {
    answer = summaryAnswer({ summary: 'Lukitus uusitaan', dates: [{ x: 1 }] })

    await readDoc()

    const stored = (await readings.find('doc'))?.reading
    expect(stored?.periods[0].lines).toHaveLength(4)
    expect(stored?.summary).toEqual([])
    expect(stored?.dates).toEqual([])
  })

  test('The summary is not logged', async () => {
    answer = summaryAnswer()

    await readDoc()

    expect(JSON.stringify(capture.lines)).not.toContain('Abloy')
  })
})

describe("Correcting a paper's summary", () => {
  const POINTS = [
    {
      text: 'Julkisivun kuntotutkimus tehdään vuonna 2025.',
      status: 'info',
      page: 1,
    },
    { text: 'Kameravalvonta tilataan.', status: 'decided', page: 2 },
  ]
  const DATES = [
    { date: '2026-09-08', time: '17:00', what: 'Tilaisuus', page: 1 },
  ]

  async function readNotice(more: Record<string, unknown> = {}) {
    pages = 3
    answer = statementAnswer({
      category: 'notice',
      summary: POINTS,
      dates: DATES,
      ...more,
    })
    await readDoc()
  }

  const keep = (
    version: string | undefined,
    more: Partial<SaveSummaryInput> = {},
  ): SaveSummaryInput => ({
    propertyId: flat,
    documentId: 'doc',
    version: version ?? '',
    points: POINTS.map((point, index) => ({
      index,
      text: point.text,
      status: point.status as 'info' | 'decided',
    })),
    dates: [{ index: 0, date: '2026-09-08', time: '17:00', what: 'Tilaisuus' }],
    ...more,
  })
  const version = async () => hash((await readings.find('doc'))?.stored ?? '')
  const save = async (
    more: Partial<SaveSummaryInput> = {},
    userId = 'annika',
  ) => saveSummaryCorrections(deps(userId), keep(await version(), more))
  const summaryOf = async () => (await readings.find('doc'))?.reading

  test('Correcting a wrong year', async () => {
    await readNotice()

    const result = await save({
      points: [
        {
          index: 0,
          text: 'Julkisivun kuntotutkimus tehdään vuonna 2027.',
          status: 'info',
        },
        { index: 1, text: POINTS[1].text, status: 'decided' },
      ],
    })

    expect(result).toEqual({ ok: true })
    const stored = await summaryOf()
    expect(stored?.summary?.[0]).toEqual({
      text: 'Julkisivun kuntotutkimus tehdään vuonna 2027.',
      status: 'info',
      page: 1,
    })
    expect(stored?.summaryCorrected).toBe(true)
    expect((await readCard()).reading.summaryCorrected).toBe(true)
    expect(capture.lines).toContainEqual(
      expect.objectContaining({
        event: 'charge_invoice.summary_corrected',
        level: 'info',
        propertyId: flat,
        documentId: 'doc',
      }),
    )
    // Nothing of the text; its year is also in every line's time.
    expect(JSON.stringify(capture.lines)).not.toContain('kuntotutkimus')
  })

  test("Changing a point's status", async () => {
    await readNotice()

    await save({
      points: [
        { index: 0, text: POINTS[0].text, status: 'info' },
        { index: 1, text: POINTS[1].text, status: 'proposed' },
      ],
    })

    expect((await summaryOf())?.summary?.[1].status).toBe('proposed')
  })

  test('Removing a point', async () => {
    await readNotice()

    await save({
      points: [{ index: 1, text: POINTS[1].text, status: 'decided' }],
    })

    expect((await summaryOf())?.summary).toEqual([POINTS[1]])
  })

  test('Correcting a date', async () => {
    await readNotice()

    await save({
      dates: [{ index: 0, date: '2026-09-09', time: null, what: 'Tilaisuus' }],
    })

    expect((await summaryOf())?.dates).toEqual([
      { date: '2026-09-09', time: null, what: 'Tilaisuus', page: 1 },
    ])
  })

  test('Removing everything', async () => {
    await readNotice()

    expect(await save({ points: [], dates: [] })).toEqual({ ok: true })

    const stored = await summaryOf()
    expect(stored?.summary).toEqual([])
    expect(stored?.dates).toEqual([])
    // Nothing is left to correct.
    expect(await save({ points: [], dates: [] })).toEqual({
      ok: false,
      reason: 'document_not_found',
    })
  })

  test("A co-owner's correction is not overwritten", async () => {
    await readNotice()
    const opened = await version()
    const first = keep(opened, {
      points: [{ index: 0, text: 'Jussin korjaus', status: 'info' }],
    })
    const second = keep(opened, {
      points: [{ index: 0, text: 'Annikan korjaus', status: 'info' }],
    })

    expect(await saveSummaryCorrections(deps('jussi'), first)).toEqual({
      ok: true,
    })
    expect(await saveSummaryCorrections(deps('annika'), second)).toEqual({
      ok: false,
      reason: 'paper_changed',
    })

    expect((await summaryOf())?.summary?.[0].text).toBe('Jussin korjaus')
  })

  test('a save after someone removed everything says that the paper changed', async () => {
    await readNotice()
    const opened = await version()
    await save({ points: [], dates: [] }, 'jussi')

    expect(await saveSummaryCorrections(deps(), keep(opened))).toEqual({
      ok: false,
      reason: 'paper_changed',
    })
    expect((await summaryOf())?.summary).toEqual([])
  })

  test("A point can't be added", async () => {
    await readNotice()
    const before = (await readings.find('doc'))?.stored

    const added = await save({
      points: [
        ...keep('').points,
        { index: 2, text: 'Kolmas kohta', status: 'info' },
      ],
    })
    const repeated = await save({
      points: [
        { index: 0, text: 'Ensimmäinen', status: 'info' },
        { index: 0, text: 'Toinen', status: 'info' },
      ],
    })
    const dated = await save({
      dates: [
        ...keep('').dates,
        { index: 1, date: '2026-10-01', time: null, what: 'Uusi' },
      ],
    })

    for (const result of [added, repeated, dated]) {
      expect(result).toEqual({ ok: false, reason: 'paper_changed' })
    }
    expect((await readings.find('doc'))?.stored).toBe(before)
  })

  test("Correcting the summary doesn't check the charges", async () => {
    answer = newYearAnswer(
      [
        line('maintenance', 'Hoitovastike', 228),
        line('financing', 'Pääomavastike 1', 93.1),
      ],
      { summary: POINTS, dates: DATES },
    )
    await readDoc()
    const before = await readCard()
    expect(before.suggestion.blocking.map((p) => p.type)).toEqual([
      'total_differs',
    ])

    await save({ points: [], dates: [] })

    const after = await readCard()
    expect(after.reviewed).toBe(false)
    expect((await readings.find('doc'))?.reviewedAt).toBeNull()
    expect(after.suggestion.blocking.map((p) => p.type)).toEqual([
      'total_differs',
    ])
    expect(after.reading.periods).toEqual(before.reading.periods)
    expect(after.reading.treatment).toEqual(before.reading.treatment)
  })

  test("A member without recording rights can't correct a summary", async () => {
    await readNotice()
    const before = (await readings.find('doc'))?.stored

    const result = await save({}, 'liisa')

    expect(result).toEqual({ ok: false, reason: 'sharing_owner_only' })
    expect((await readings.find('doc'))?.stored).toBe(before)
  })

  test('A document of another kind has no summary to correct', async () => {
    await readNotice()
    await exec(`UPDATE property_documents SET kind = 'other' WHERE id = 'doc'`)

    expect(await save()).toEqual({ ok: false, reason: 'document_not_found' })
  })

  test('A correction sends nothing to the provider and changes no flat data', async () => {
    await readNotice()
    requests = []
    const charges = await recurring.forProperty(flat)

    await save({ points: [] })

    expect(requests).toEqual([])
    expect(await recurring.forProperty(flat)).toEqual(charges)
    expect(await recordedChanges(flat)).toEqual([])
    expect(notified).toEqual([])
  })
})
