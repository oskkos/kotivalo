import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { MAX_READING_BYTES } from '#/lib/receipt-reading'
import { AiError, type Ai, type ReadRequest } from '#/server/ai/ai'
import {
  AI_PAGES_ALL_PER_DAY,
  sharedAllowance,
  userAllowance,
} from '#/server/ai/allowance'
import { rateLimit } from '#/server/db/schema'
import { createCaptureAi } from '#/server/platform/ai.server'
import { createDb } from '#/server/platform/db.server'
import { consumeLimit } from '#/server/platform/limits.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { readingChoiceRepository } from './reading-choice.repository.server'
import { setReceiptReading } from './reading-choice.server'
import {
  readReceipt,
  uploadOf,
  type ReadingDeps,
  type ReadingUpload,
} from './reading.server'

const db = createDb(env.DB)

/** Annika's first reading of the day, in Finland 10:00 on 4 January 2027. */
const MORNING = new Date(Date.UTC(2027, 0, 4, 8, 0, 0))
const at = (hours: number, day = 4) =>
  new Date(Date.UTC(2027, 0, day, hours, 0, 0))

let capture = createCaptureLogger()
let clock = MORNING
let flat = ''
let rantatie = ''
let requests: ReadRequest[] = []
let pages = 1
let answer: unknown = receipt()

function receipt(changes: Record<string, unknown> = {}) {
  return {
    kind: 'receipt',
    total: 64.15,
    date: '2026-11-14',
    vendor: 'Rauta-Esimerkki Oy',
    category: 'annual_repair',
    description: 'Seinämaali ja maalitela',
    ...changes,
  }
}

/** A provider that answers with `answer`, counts `pages` and keeps its requests. */
const provider: Ai = {
  ask: () => Promise.reject(new Error('These tests ask no question')),
  readDocument: (request) => {
    requests.push(request)
    // The provider reads no more pages than it was asked for.
    return Promise.resolve({
      answer,
      pages: Math.min(pages, request.maxPages),
      model: 'test',
    })
  },
}

function deps(userId = 'annika', ai: Ai | undefined = provider): ReadingDeps {
  return {
    userId,
    sharing: sharingRepository(db),
    ownership: ownershipRepository(db),
    plans: planRepository(db),
    choice: readingChoiceRepository(db),
    ai,
    consumeLimit: (key, rule, amount) =>
      consumeLimit(db, key, rule, clock, amount),
    log: capture.log,
    now: () => clock,
    locale: 'fi',
  }
}

const jpeg = (size = 1000) => {
  const bytes = new Uint8Array(size)
  bytes.set([0xff, 0xd8, 0xff, 0xe0])
  return bytes
}

const pdf = (size = 300_000) => {
  const bytes = new Uint8Array(size)
  bytes.set(new TextEncoder().encode('%PDF-1.7\n'))
  return bytes
}

const read = (
  userId = 'annika',
  bytes: Uint8Array = jpeg(),
  propertyId = flat,
  ai: Ai | undefined = provider,
) => readReceipt(deps(userId, ai), propertyId, uploadOf(bytes))

/** Reads `count` images at `hour` on 4 January. */
async function readImages(count: number, userId = 'annika', hour = 8) {
  clock = at(hour)
  for (let i = 0; i < count; i += 1) {
    const result = await read(userId)
    if (!result.ok) {
      throw new Error(`reading ${String(i + 1)} was refused: ${result.reason}`)
    }
  }
}

const countOf = async (key: string) =>
  (await db.select().from(rateLimit)).find((row) => row.key === key)?.count

const events = () => capture.lines.map((line) => line.event)

beforeEach(async () => {
  capture = createCaptureLogger()
  clock = MORNING
  requests = []
  pages = 1
  answer = receipt()
  await emptyTables(
    'rate_limit',
    'plus_subscriptions',
    'ownership_periods',
    'property_access',
    'properties',
    'user',
  )
  for (const name of ['annika', 'jussi', 'matti', 'pekka']) {
    await addTestUser(name)
  }
  await grantPlus('annika')
  const address = (streetAddress: string, city: string) => ({
    streetAddress,
    postcode: '33100',
    city,
    roomCount: 2 as const,
    floorArea: 485,
  })
  flat = (
    await propertyRepository(db).create(
      'annika',
      address('Kuusikuja 3 B 12', 'Tampere'),
      MORNING,
      '2025-03-01',
    )
  ).id
  rantatie = (
    await propertyRepository(db).create(
      'pekka',
      address('Rantatie 15 C 21', 'Tampere'),
      MORNING,
      '2025-03-01',
    )
  ).id
  // Jussi owns Annika's flat too, Matti is a member without recording rights.
  await env.DB.prepare(
    "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'jussi', 'owner', ?), (?, 'matti', 'member', ?)",
  )
    .bind(flat, MORNING.getTime(), flat, MORNING.getTime())
    .run()
})

describe('Choosing whether receipts are read', () => {
  const choose = (on: boolean, userId = 'annika') =>
    setReceiptReading(
      {
        userId,
        choice: readingChoiceRepository(db),
        log: capture.log,
        now: () => clock,
      },
      on,
    )

  test('The server refuses a reading that was turned off', async () => {
    await choose(false)

    expect(await read()).toEqual({ ok: false, reason: 'reading_not_available' })

    expect(requests).toEqual([])
    expect(await countOf(userAllowance('annika').key)).toBeUndefined()
    expect(await countOf(sharedAllowance.key)).toBeUndefined()
  })

  test("One user's choice doesn't affect another's", async () => {
    await choose(false)

    expect(await read('jussi')).toMatchObject({ ok: true })
  })

  test('it is on until turned off, and a change is logged once', async () => {
    const choice = readingChoiceRepository(db)
    expect(await choice.isOn('annika')).toBe(true)

    await choose(true)
    await choose(false)
    await choose(false)

    expect(await choice.isOn('annika')).toBe(false)
    expect(
      capture.lines.filter(
        (line) => line.event === 'receipt_reading.setting_changed',
      ),
    ).toHaveLength(1)
    await choose(true)
    expect(await read()).toMatchObject({ ok: true })
  })

  test('the last of two choices that overlap stays', async () => {
    await choose(false)

    await Promise.all([choose(true), choose(false)])

    expect(await readingChoiceRepository(db).isOn('annika')).toBe(false)
  })
})

describe('What a receipt reading fills in', () => {
  test('a receipt gives the suggestion the form is filled in from', async () => {
    expect(await read()).toEqual({
      ok: true,
      suggestion: {
        kind: 'receipt',
        amount: 6415,
        date: '2026-11-14',
        category: 'annual_repair',
        note: 'Seinämaali ja maalitela · Rauta-Esimerkki Oy',
      },
    })
    expect(requests).toHaveLength(1)
    expect(requests[0]).toMatchObject({
      feature: 'receipt',
      file: { contentType: 'image/jpeg' },
    })
  })

  test("The description is in the user's language", async () => {
    await readReceipt({ ...deps(), locale: 'sv' }, flat, uploadOf(jpeg()))

    expect(requests[0]?.instructions).toContain('in Swedish')
  })

  test('A date before the ownership is left out', async () => {
    answer = receipt({ date: '2025-02-27' })

    expect(await read()).toMatchObject({
      ok: true,
      suggestion: { date: null, amount: 6415, category: 'annual_repair' },
    })
  })

  test('A future date is left out', async () => {
    answer = receipt({ date: '2027-01-10' })

    expect(await read()).toMatchObject({
      ok: true,
      suggestion: { date: null, amount: 6415 },
    })
  })

  test('an answer that breaks the schema is nothing found, and is logged', async () => {
    answer = { kind: 'receipt', total: 'lots' }

    expect(await read()).toEqual({
      ok: true,
      suggestion: {
        kind: 'receipt',
        amount: null,
        date: null,
        category: null,
        note: null,
      },
    })
    expect(events()).toContain('receipt_reading.answer_invalid')
  })

  test('a housing charge invoice gives nothing to fill in', async () => {
    answer = receipt({ kind: 'housing_charge', total: 228 })

    expect(await read()).toMatchObject({
      ok: true,
      suggestion: { kind: 'housing_charge', amount: null, note: null },
    })
  })

  test('A co-owner of a covered flat is read', async () => {
    // Jussi has no Plus of his own.
    const result = await read('jussi', jpeg(), flat, createCaptureAi({}))

    expect(result).toMatchObject({
      ok: true,
      suggestion: { kind: 'receipt', amount: 6415 },
    })
  })
})

describe('Receipt reading comes with Kotivalo Plus', () => {
  test('The server refuses a flat no Plus covers', async () => {
    expect(await read('pekka', jpeg(), rantatie)).toEqual({
      ok: false,
      reason: 'reading_not_available',
    })
    expect(requests).toHaveLength(0)
    expect(await countOf(userAllowance('pekka').key)).toBeUndefined()
  })

  test('A member without recording rights is refused', async () => {
    expect(await read('matti')).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect(requests).toHaveLength(0)
    expect(await countOf(userAllowance('matti').key)).toBeUndefined()
  })

  test('a flat the user has no access to is not found', async () => {
    expect(await read('pekka')).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })

  test('A file of the wrong type is refused before reading', async () => {
    const text = new TextEncoder().encode('Tämä ei ole kuva')

    expect(await read('annika', text)).toEqual({
      ok: false,
      reason: 'receipt_unsupported_type',
    })
    expect(requests).toHaveLength(0)
    expect(await countOf(userAllowance('annika').key)).toBeUndefined()
  })

  test('The server refuses a file too large to read', async () => {
    let bytesRead = false
    const large: ReadingUpload = {
      size: MAX_READING_BYTES + 1,
      bytes: () => {
        bytesRead = true
        return Promise.resolve(pdf(MAX_READING_BYTES + 1))
      },
    }

    expect(await readReceipt(deps(), flat, large)).toEqual({
      ok: false,
      reason: 'reading_file_too_large',
    })
    expect(bytesRead).toBe(false)
    expect(requests).toHaveLength(0)
    expect(await countOf(userAllowance('annika').key)).toBeUndefined()
  })

  test('a file of exactly the limit is read', async () => {
    expect(await read('annika', pdf(MAX_READING_BYTES))).toMatchObject({
      ok: true,
    })
  })

  test('AI can be turned off', async () => {
    const off = { ...deps(), ai: undefined }

    expect(await readReceipt(off, flat, uploadOf(jpeg()))).toEqual({
      ok: false,
      reason: 'reading_unavailable',
    })
    expect(requests).toHaveLength(0)
    expect(await countOf(userAllowance('annika').key)).toBeUndefined()
  })
})

describe('When the provider fails', () => {
  const failing: Ai = {
    ask: () => Promise.reject(new Error('These tests ask no question')),
    readDocument: () =>
      Promise.reject(new AiError('unavailable', 'The provider is down')),
  }

  test('a failure is reading_unavailable and counts as one page', async () => {
    expect(await read('annika', jpeg(), flat, failing)).toEqual({
      ok: false,
      reason: 'reading_unavailable',
    })
    expect(await countOf(userAllowance('annika').key)).toBe(1)
  })

  test('a bug in the provider is not hidden as a refusal', async () => {
    const broken: Ai = {
      ask: () => Promise.reject(new Error('These tests ask no question')),
      readDocument: () => Promise.reject(new TypeError('x')),
    }

    await expect(read('annika', jpeg(), flat, broken)).rejects.toThrow(
      TypeError,
    )
  })
})

describe('The daily AI allowance', () => {
  test('The 21st page of a day is refused', async () => {
    await readImages(20, 'annika', 8)
    clock = at(15)

    const result = await read()

    expect(result).toEqual({
      ok: false,
      reason: 'reading_limit_reached',
      availableAt: '2027-01-05T08:00:00.000Z',
    })
    expect(requests).toHaveLength(20)
  })

  test('A PDF counts as the pages read', async () => {
    await readImages(16)
    // A PDF of six pages: the first four are read.
    pages = 6

    expect(await read('annika', pdf())).toMatchObject({ ok: true })
    pages = 1

    expect(await read()).toMatchObject({
      ok: false,
      reason: 'reading_limit_reached',
    })
    expect(await countOf(userAllowance('annika').key)).toBe(21)
  })

  test('A PDF of one page counts as one', async () => {
    await readImages(18)

    expect(await read('annika', pdf())).toMatchObject({ ok: true })
    expect(await read()).toMatchObject({ ok: true })
  })

  test('The last reading stays within the allowance', async () => {
    await readImages(19)
    pages = 4

    expect(await read('annika', pdf())).toMatchObject({ ok: true })
    expect(requests.at(-1)?.maxPages).toBe(1)
    expect(await countOf(userAllowance('annika').key)).toBe(20)
    pages = 1

    expect(await read()).toMatchObject({
      ok: false,
      reason: 'reading_limit_reached',
    })
  })

  test('A receipt PDF is read from its first four pages', async () => {
    pages = 6

    expect(await read('annika', pdf())).toMatchObject({ ok: true })

    expect(requests.at(-1)?.maxPages).toBe(4)
    // A receipt keeps the provider's own limit.
    expect(requests.at(-1)?.timeoutMs).toBeUndefined()
    expect(await countOf(userAllowance('annika').key)).toBe(4)
  })

  test('The allowance comes back after 24 hours', async () => {
    await readImages(20, 'annika', 8)
    clock = at(8, 5)

    expect(await read()).toMatchObject({ ok: true })
  })

  test('the allowance has not come back a minute before', async () => {
    await readImages(20, 'annika', 8)
    clock = new Date(at(8, 5).getTime() - 60_000)

    expect(await read()).toMatchObject({ reason: 'reading_limit_reached' })
  })

  test("One user's readings don't use another's", async () => {
    await readImages(20, 'annika', 8)

    expect(await read('jussi')).toMatchObject({ ok: true })
  })

  test('All users together have a cap', async () => {
    const shared = sharedAllowance
    await db.insert(rateLimit).values({
      key: shared.key,
      count: AI_PAGES_ALL_PER_DAY,
      windowStart: MORNING,
    })

    const result = await read('jussi')

    expect(result).toEqual({ ok: false, reason: 'reading_unavailable' })
    expect(requests).toHaveLength(0)
    expect(capture.lines).toContainEqual(
      expect.objectContaining({
        event: 'ai.allowance_exhausted',
        level: 'error',
      }),
    )
  })

  test("A refused flat doesn't count", async () => {
    for (let i = 0; i < 25; i += 1) {
      expect(await read('pekka', jpeg(), rantatie)).toMatchObject({
        reason: 'reading_not_available',
      })
    }
    await grantPlus('pekka')

    expect(await read('pekka', jpeg(), rantatie)).toMatchObject({ ok: true })
    expect(await countOf(userAllowance('pekka').key)).toBe(1)
  })

  test('a reading counts on the shared cap too', async () => {
    await readImages(2)

    expect(await countOf(sharedAllowance.key)).toBe(2)
  })
})

describe('What AI calls log', () => {
  test('Reaching the allowance is a warning', async () => {
    await readImages(20)

    await read()

    expect(capture.lines).toContainEqual(
      expect.objectContaining({
        event: 'ai.allowance_reached',
        level: 'warn',
        userId: 'annika',
      }),
    )
  })
})
