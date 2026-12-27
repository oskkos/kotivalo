import { ignoreChangeNotifications } from '#/test/change-notifications'
import { recordedChanges } from '#/test/changes'
import { changeRepository } from '#/features/change-history/change.repository.server'
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import type { FileStorage } from '#/server/files/storage'
import { usageOf } from '#/server/db/storage-usage'
import { readingChoiceRepository } from '#/features/receipt-reading/reading-choice.repository.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { createDb } from '#/server/platform/db.server'
import {
  createCaptureLogger,
  type LogLine,
} from '#/server/platform/logger.server'
import { createR2Storage } from '#/server/platform/storage.server'
import { grantPlus, removePlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import {
  transactionRepository,
  type TransactionFields,
} from './transaction.repository.server'
import {
  createTransaction,
  deleteTransaction,
  getNewTransactionOptions,
  getTransaction,
  getEntriesSince,
  getTransactions,
  updateTransaction,
  type NewTransactionOptionsDeps,
  type Upload,
} from './transactions.server'

const db = createDb(env.DB)
const r2 = createR2Storage(env.FILES)
// 21 November 2026 at noon in Finland.
const now = new Date(Date.UTC(2026, 10, 21, 10, 0, 0))
let captured: LogLine[][] = []
/** Every line logged since the test started, across deps() calls. */
const logLines = () => captured.flat()
let flat = ''

function deps(
  userId: string,
  storage: FileStorage = r2,
  transactions = transactionRepository(db),
): NewTransactionOptionsDeps {
  const capture = createCaptureLogger()
  captured.push(capture.lines)
  return {
    userId,
    transactions,
    properties: propertyRepository(db),
    ownership: ownershipRepository(db),
    sharing: sharingRepository(db),
    plans: planRepository(db),
    aiOn: true,
    readingChoice: readingChoiceRepository(db),
    storage,
    log: capture.log,
    changes: changeRepository(db),
    notify: ignoreChangeNotifications,
    now: () => now,
  }
}

const repair: TransactionFields = {
  type: 'expense',
  category: 'annual_repair',
  improvementDeduction: null,
  amount: 14550,
  date: '2026-11-12',
  note: 'Putkimies, keittiön hana',
}

const jpeg = (size = 1000): Upload => {
  const bytes = new Uint8Array(size)
  bytes.set([0xff, 0xd8, 0xff, 0xe0])
  return { bytes, filename: 'kuitti_hana.jpg' }
}

const pdf = (size = 300_000): Upload => {
  const bytes = new Uint8Array(size)
  bytes.set(new TextEncoder().encode('%PDF-1.7\n'))
  bytes[size - 1] = 0x0a
  return { bytes, filename: 'kuitti.pdf' }
}

const fileKeys = async () =>
  (await env.FILES.list({ prefix: 'receipts/' })).objects.map((o) => o.key)

const events = () => logLines().map((line) => line.event)

async function created(userId = 'annika', upload: Upload | null = jpeg()) {
  const result = await createTransaction(deps(userId), flat, repair, upload)
  if (!result.ok) {
    throw new Error(result.reason)
  }
  return result.transactionId
}

async function details(id: string, userId = 'annika') {
  const result = await getTransaction(deps(userId), flat, id)
  if (!result.ok) {
    throw new Error(result.reason)
  }
  return result.entry
}

beforeEach(async () => {
  captured = []
  await emptyTables(
    'plus_subscriptions',
    'property_documents',
    'receipts',
    'transactions',
    'recurring_amounts',
    'financing_treatments',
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
  await addTestUser('matti')
  await env.DB.prepare(
    "UPDATE user SET name = CASE id WHEN 'annika' THEN 'Annika' WHEN 'jussi' THEN 'Jussi' ELSE 'Matti' END",
  ).run()
  flat = (
    await propertyRepository(db).create(
      'annika',
      {
        streetAddress: 'Kuusikuja 3 B 12',
        postcode: '33100',
        city: 'Tampere',
        roomCount: 2,
        floorArea: 485,
      },
      now,
      '2025-03-01',
    )
  ).id
  await env.DB.prepare(
    "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'jussi', 'owner', ?), (?, 'matti', 'member', ?)",
  )
    .bind(flat, now.getTime(), flat, now.getTime())
    .run()
})

describe('Logging an entry', () => {
  test('Logging an annual repair', async () => {
    const id = await created('annika', null)
    expect(await details(id)).toMatchObject({
      ...repair,
      createdBy: { id: 'annika', name: 'Annika' },
      receipt: null,
    })
    const list = await getTransactions(deps('annika'), flat, undefined)
    expect(list.ok && list.entries.map((entry) => entry.id)).toEqual([id])
    expect(logLines()).toContainEqual(
      expect.objectContaining({
        event: 'transaction.created',
        propertyId: flat,
        transactionId: id,
        type: 'expense',
        category: 'annual_repair',
        hasReceipt: false,
      }),
    )
  })

  test('A future date is refused', async () => {
    expect(
      await createTransaction(
        deps('annika'),
        flat,
        { ...repair, date: '2026-11-22' },
        jpeg(),
      ),
    ).toEqual({ ok: false, reason: 'transaction_date_in_future' })
    expect(await fileKeys()).toEqual([])
  })

  test('A date before the ownership is refused', async () => {
    expect(
      await createTransaction(
        deps('annika'),
        flat,
        { ...repair, date: '2025-02-28' },
        null,
      ),
    ).toEqual({ ok: false, reason: 'transaction_date_before_ownership' })
  })

  test("A member can't log an entry", async () => {
    expect(
      await createTransaction(deps('matti'), flat, repair, jpeg()),
    ).toEqual({ ok: false, reason: 'sharing_owner_only' })
    expect(await fileKeys()).toEqual([])
  })

  test('a user without access gets property_not_found', async () => {
    await addTestUser('outsider')
    expect(
      await createTransaction(deps('outsider'), flat, repair, null),
    ).toEqual({ ok: false, reason: 'property_not_found' })
  })
})

describe('Attaching a receipt', () => {
  test('Logging an expense with a receipt photo', async () => {
    const id = await created()
    expect((await details(id)).receipt).toMatchObject({
      contentType: 'image/jpeg',
      size: 1000,
      filename: 'kuitti_hana.jpg',
    })
    expect(await fileKeys()).toHaveLength(1)
  })

  test('A PDF receipt is stored as it is', async () => {
    const upload = pdf()
    const id = await created('annika', upload)
    const [key = ''] = await fileKeys()
    const stored = await env.FILES.get(key)
    if (!stored) {
      throw new Error('The receipt was not stored')
    }
    expect(new Uint8Array(await stored.arrayBuffer())).toEqual(upload.bytes)
    expect((await details(id)).receipt?.contentType).toBe('application/pdf')
  })

  test("A file that isn't an image or a PDF is refused", async () => {
    const text = {
      bytes: new TextEncoder().encode('not a receipt'),
      filename: 'kuitti.jpg',
    }
    expect(await createTransaction(deps('annika'), flat, repair, text)).toEqual(
      { ok: false, reason: 'receipt_unsupported_type' },
    )
    expect(await fileKeys()).toEqual([])
    const list = await getTransactions(deps('annika'), flat, 2026)
    expect(list.ok && list.entries).toEqual([])
    expect(logLines()).toContainEqual(
      expect.objectContaining({
        event: 'transaction.receipt_refused',
        problem: 'unsupported_type',
      }),
    )
  })

  test('A file over 10 MB is refused', async () => {
    expect(
      await createTransaction(
        deps('annika'),
        flat,
        repair,
        pdf(11 * 1024 * 1024),
      ),
    ).toEqual({ ok: false, reason: 'receipt_too_large' })
    expect(await fileKeys()).toEqual([])
  })

  test('the file is deleted when the database write fails', async () => {
    const failing = {
      ...transactionRepository(db),
      create: () => Promise.reject(new Error('D1 is down')),
    }
    await expect(
      createTransaction(deps('annika', r2, failing), flat, repair, jpeg()),
    ).rejects.toThrow('D1 is down')
    expect(await fileKeys()).toEqual([])
  })
})

describe('Storage quota by plan', () => {
  const FREE = 104_857_600
  const numbers = (files: number) =>
    `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${String(files)})`

  /**
   * Receipt rows straight in, each with an entry of its own on the flat: only
   * the recorded sizes count, not the files.
   */
  const recordUploads = async (
    userId: string,
    files: number,
    size: number,
    propertyId = flat,
  ) => {
    await env.DB.prepare(
      `${numbers(files)} INSERT INTO transactions (id, property_id, type, category, amount, date, created_by, created_at, updated_at) SELECT ? || '-' || i, ?, 'expense', 'annual_repair', 100, '2026-11-12', ?, 0, 0 FROM n`,
    )
      .bind(userId, propertyId, userId)
      .run()
    await env.DB.prepare(
      `${numbers(files)} INSERT INTO receipts (id, transaction_id, key, content_type, size, filename, uploaded_by, created_at) SELECT ? || '-r' || i, ? || '-' || i, 'receipts/' || ? || i, 'image/jpeg', ?, 'k.jpg', ?, 0 FROM n`,
    )
      .bind(userId, userId, userId, size, userId)
      .run()
  }

  /** Document rows straight in, for the quota: the files don't exist. */
  const recordDocuments = async (
    userId: string,
    files: number,
    size: number,
  ) => {
    await env.DB.prepare(
      `${numbers(files)} INSERT INTO property_documents (id, property_id, kind, name, date, key, content_type, size, filename, uploaded_by, created_at, updated_at) SELECT ? || '-d' || i, ?, 'other', 'Dokumentti', '2026-11-21', 'attachments/' || ? || i, 'application/pdf', ?, 'd.pdf', ?, 0, 0 FROM n`,
    )
      .bind(userId, flat, userId, size, userId)
      .run()
  }

  /** A flat of the user's own, apart from the shared one. */
  const ownFlat = async (userId: string) =>
    (
      await propertyRepository(db).create(
        userId,
        {
          streetAddress: 'Rantatie 12 C 30',
          postcode: '33100',
          city: 'Tampere',
          roomCount: 1,
          floorArea: 300,
        },
        now,
        '2025-03-01',
      )
    ).id

  const entryCount = async () =>
    (
      await env.DB.prepare('SELECT COUNT(*) AS n FROM transactions').first<{
        n: number
      }>()
    )?.n

  test('A receipt over the free quota is refused', async () => {
    await recordUploads('annika', 1, 104_400_000)
    const before = await entryCount()

    expect(
      await createTransaction(deps('annika'), flat, repair, jpeg(500_000)),
    ).toEqual({ ok: false, reason: 'storage_quota_full' })

    expect(await fileKeys()).toEqual([])
    expect(await entryCount()).toBe(before)
    expect(events()).toContain('transaction.quota_exceeded')
  })

  test('Plus holds 5 GB', async () => {
    await grantPlus('annika')
    await recordUploads('annika', 1, 1_000_000_000)

    expect(
      (await createTransaction(deps('annika'), flat, repair, jpeg(500_000))).ok,
    ).toBe(true)
  })

  test('The number of files has no limit', async () => {
    await recordUploads('annika', 1500, 10_000)

    expect(
      (await createTransaction(deps('annika'), flat, repair, jpeg(10_000))).ok,
    ).toBe(true)
  })

  test('A file on a covered flat counts toward the Plus holder', async () => {
    await grantPlus('annika')
    const rantatie = await ownFlat('jussi')
    await recordUploads('jussi', 1, 104_400_000, rantatie)

    const result = await createTransaction(
      deps('jussi'),
      flat,
      repair,
      jpeg(2_000_000),
    )

    expect(result.ok).toBe(true)
    expect(await usageOf(db, 'annika')).toBe(2_000_000)
    expect(await usageOf(db, 'jussi')).toBe(104_400_000)
  })

  test('Files over the quota after Plus ends are kept', async () => {
    await grantPlus('annika')
    await recordUploads('annika', 1, 300_000_000)
    await removePlus('annika')

    expect(
      await createTransaction(deps('annika'), flat, repair, jpeg(500_000)),
    ).toEqual({ ok: false, reason: 'storage_quota_full' })
    expect(await usageOf(db, 'annika')).toBe(300_000_000)
    expect(await entryCount()).toBe(1)
  })

  test('Documents count towards the receipt quota', async () => {
    await recordUploads('annika', 1, 60_000_000)
    await recordDocuments('annika', 1, 44_400_000)

    expect(
      await createTransaction(deps('annika'), flat, repair, jpeg(500_000)),
    ).toEqual({ ok: false, reason: 'storage_quota_full' })
    expect(await fileKeys()).toEqual([])
  })

  test('documents and receipts are summed per uploader', async () => {
    await recordUploads('annika', 2, 100)
    await recordDocuments('annika', 3, 10)
    await recordDocuments('jussi', 5, 1000)

    expect(await usageOf(db, 'annika')).toBe(230)
    expect(await usageOf(db, 'jussi')).toBe(5000)
  })

  test('a replaced receipt is left out of the usage', async () => {
    await recordUploads('annika', 2, 100)
    await recordDocuments('annika', 1, 10)
    const entry = await created()

    expect(await usageOf(db, 'annika')).toBe(1210)
    expect(await usageOf(db, 'annika', entry)).toBe(210)
  })

  test("Another uploader's files on an uncovered flat don't count", async () => {
    await recordUploads('jussi', 1, 104_400_000)

    expect(
      (await createTransaction(deps('annika'), flat, repair, jpeg(500_000))).ok,
    ).toBe(true)
  })

  test('the write itself refuses a receipt over the quota', async () => {
    await recordUploads('annika', 1, FREE - 1500)
    // Both checks before the writes see room for one receipt of 1,000
    // bytes; only one write fits.
    const results = await Promise.all([
      createTransaction(deps('annika'), flat, repair, jpeg()),
      createTransaction(deps('annika'), flat, repair, jpeg()),
    ])
    expect(results.map((result) => result.ok).sort()).toEqual([false, true])
    expect(results).toContainEqual({ ok: false, reason: 'storage_quota_full' })
    expect(await fileKeys()).toHaveLength(1)
  })

  test('a replacement over the quota changes nothing', async () => {
    const id = await created()
    await recordUploads('annika', 1, FREE - 1000)
    expect(
      await updateTransaction(deps('annika'), flat, id, repair, {
        action: 'replace',
        upload: jpeg(2000),
      }),
    ).toEqual({ ok: false, reason: 'storage_quota_full' })
    expect((await details(id)).receipt?.size).toBe(1000)
    expect(await fileKeys()).toHaveLength(1)
  })

  test('a replacement that fits without the old receipt is allowed', async () => {
    const id = await created()
    // With the entry's own receipt, the user is at the quota.
    await recordUploads('annika', 1, FREE - 1000)
    expect(
      await updateTransaction(deps('annika'), flat, id, repair, {
        action: 'replace',
        upload: jpeg(1000),
      }),
    ).toEqual({ ok: true })
    expect((await details(id)).receipt?.size).toBe(1000)
  })

  test("Another owner's files don't count", async () => {
    await recordUploads('jussi', 1000, 1)
    expect(
      (await createTransaction(deps('annika'), flat, repair, jpeg())).ok,
    ).toBe(true)
  })
})

describe('Editing an entry', () => {
  test('Correcting the amount', async () => {
    const id = await created()
    expect(
      await updateTransaction(
        deps('annika'),
        flat,
        id,
        { ...repair, amount: 15450 },
        { action: 'keep' },
      ),
    ).toEqual({ ok: true })
    expect(await details(id)).toMatchObject({ ...repair, amount: 15450 })
    expect(logLines()).toContainEqual(
      expect.objectContaining({
        event: 'transaction.updated',
        receiptChange: 'none',
      }),
    )
  })

  test('A co-owner edits an entry', async () => {
    const id = await created('jussi', null)
    await updateTransaction(
      deps('annika'),
      flat,
      id,
      { ...repair, note: 'Hana ja tiiviste' },
      { action: 'keep' },
    )
    expect(await details(id)).toMatchObject({
      note: 'Hana ja tiiviste',
      createdBy: { id: 'jussi', name: 'Jussi' },
    })
  })

  test('Replacing the receipt deletes the old file', async () => {
    const id = await created()
    const [oldKey] = await fileKeys()
    await updateTransaction(deps('annika'), flat, id, repair, {
      action: 'replace',
      upload: pdf(),
    })
    const keys = await fileKeys()
    expect(keys).toHaveLength(1)
    expect(keys).not.toContain(oldKey)
    expect((await details(id)).receipt?.contentType).toBe('application/pdf')
    expect(logLines()).toContainEqual(
      expect.objectContaining({ receiptChange: 'replaced' }),
    )
  })

  test('Removing the receipt', async () => {
    const id = await created()
    await updateTransaction(deps('annika'), flat, id, repair, {
      action: 'remove',
    })
    expect((await details(id)).receipt).toBeNull()
    expect(await fileKeys()).toEqual([])
  })

  test('Editing a deleted entry is refused', async () => {
    const id = await created('jussi')
    await deleteTransaction(deps('jussi'), flat, id)
    expect(
      await updateTransaction(deps('annika'), flat, id, repair, {
        action: 'replace',
        upload: jpeg(),
      }),
    ).toEqual({ ok: false, reason: 'transaction_not_found' })
    expect(await fileKeys()).toEqual([])
  })

  test("A member can't edit an entry", async () => {
    const id = await created()
    expect(
      await updateTransaction(
        deps('matti'),
        flat,
        id,
        { ...repair, amount: 1 },
        { action: 'remove' },
      ),
    ).toEqual({ ok: false, reason: 'sharing_owner_only' })
    expect(await details(id)).toMatchObject({ amount: 14550 })
    expect(await fileKeys()).toHaveLength(1)
  })

  test('a failed delete of the old file is logged as an error', async () => {
    const id = await created()
    const broken: FileStorage = {
      ...r2,
      deleteMany: () => Promise.reject(new Error('R2 is down')),
    }
    expect(
      await updateTransaction(deps('annika', broken), flat, id, repair, {
        action: 'remove',
      }),
    ).toEqual({ ok: true })
    expect(logLines()).toContainEqual(
      expect.objectContaining({
        level: 'error',
        event: 'transaction.receipt_delete_failed',
      }),
    )
  })
})

describe('Choosing how an improvement is deducted', () => {
  const improvement = (
    improvementDeduction: TransactionFields['improvementDeduction'],
  ): TransactionFields => ({
    ...repair,
    category: 'improvement',
    amount: 840000,
    date: '2026-03-12',
    note: null,
    improvementDeduction,
  })

  async function createdImprovement(
    improvementDeduction: TransactionFields['improvementDeduction'],
  ) {
    const result = await createTransaction(
      deps('annika'),
      flat,
      improvement(improvementDeduction),
      null,
    )
    if (!result.ok) {
      throw new Error(result.reason)
    }
    return result.transactionId
  }

  test('Saving an improvement to the acquisition cost', async () => {
    const id = await createdImprovement('acquisition_cost')
    expect(await details(id)).toMatchObject({
      type: 'expense',
      category: 'improvement',
      amount: 840000,
      improvementDeduction: 'acquisition_cost',
    })
    // The log has ids, never the choice.
    const line = logLines().find((l) => l.event === 'transaction.created')
    expect(JSON.stringify(line)).not.toContain('acquisition_cost')
  })

  test('Changing the choice', async () => {
    const id = await createdImprovement('ten_year')
    expect(
      await updateTransaction(
        deps('annika'),
        flat,
        id,
        improvement('acquisition_cost'),
        { action: 'keep' },
      ),
    ).toEqual({ ok: true })
    expect(await details(id)).toMatchObject({
      ...improvement('acquisition_cost'),
    })
    const line = logLines().find((l) => l.event === 'transaction.updated')
    expect(JSON.stringify(line)).not.toContain('acquisition_cost')
  })

  test('Another category stores no choice', async () => {
    const id = await createdImprovement('ten_year')
    await updateTransaction(
      deps('annika'),
      flat,
      id,
      { ...improvement('ten_year'), category: 'annual_repair' },
      { action: 'keep' },
    )
    expect(await details(id)).toMatchObject({
      category: 'annual_repair',
      improvementDeduction: null,
    })
  })
})

describe('Deleting an entry', () => {
  test('Deleting an entry with its receipt', async () => {
    const id = await created()
    expect(await deleteTransaction(deps('annika'), flat, id)).toEqual({
      ok: true,
    })
    const list = await getTransactions(deps('annika'), flat, 2026)
    expect(list.ok && list.entries).toEqual([])
    expect(await fileKeys()).toEqual([])
    expect(events()).toContain('transaction.deleted')
  })

  test("A member can't delete an entry", async () => {
    const id = await created()
    expect(await deleteTransaction(deps('matti'), flat, id)).toEqual({
      ok: false,
      reason: 'sharing_owner_only',
    })
    expect(await fileKeys()).toHaveLength(1)
  })
})

describe('The entries page', () => {
  test('the year shows its totals and the years with entries', async () => {
    const add = (fields: Partial<TransactionFields>) =>
      createTransaction(deps('annika'), flat, { ...repair, ...fields }, null)
    await add({ amount: 14550, date: '2026-11-12' })
    await add({
      type: 'income',
      category: 'tenant_water_charge',
      amount: 4000,
      date: '2026-11-03',
    })
    await add({ amount: 18600, date: '2026-10-28' })
    await add({ amount: 21000, date: '2025-12-09' })
    const view = await getTransactions(deps('matti'), flat, undefined)
    expect(view).toMatchObject({
      ok: true,
      role: 'member',
      year: 2026,
      years: [2026, 2025],
      totals: { income: 4000, expense: 33150 },
    })
    expect(view.ok && view.entries.map((entry) => entry.date)).toEqual([
      '2026-11-12',
      '2026-11-03',
      '2026-10-28',
    ])
  })

  test('a year without entries left stays in the years', async () => {
    const { ok } = await createTransaction(
      deps('annika'),
      flat,
      { ...repair, date: '2025-05-02' },
      null,
    )
    expect(ok).toBe(true)
    const listed = await getTransactions(deps('annika'), flat, 2025)
    const id = listed.ok ? (listed.entries[0]?.id ?? '') : ''
    expect((await deleteTransaction(deps('annika'), flat, id)).ok).toBe(true)
    expect(await getTransactions(deps('annika'), flat, 2025)).toMatchObject({
      year: 2025,
      years: [2026, 2025],
      entries: [],
    })
  })

  test('a user without access gets property_not_found', async () => {
    await addTestUser('outsider')
    expect(await getTransactions(deps('outsider'), flat, 2026)).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })
})

/** Matti, the flat's member, gets the right to record on it. */
const giveMattiTheRight = () =>
  env.DB.prepare(
    "UPDATE property_access SET recording_granted_at = 1 WHERE user_id = 'matti'",
  ).run()

describe('A member with recording rights on the views', () => {
  test('The Entries view carries the right and whether the user can record', async () => {
    await grantPlus('annika')
    await grantPlus('jussi')
    const without = await getTransactions(deps('matti'), flat, 2026)
    await giveMattiTheRight()
    const withRight = await getTransactions(deps('matti'), flat, 2026)

    expect(without).toMatchObject({
      role: 'member',
      recording: false,
      canRecord: false,
    })
    expect(withRight).toMatchObject({
      role: 'member',
      recording: true,
      canRecord: true,
    })
  })
})

describe('New entry from the bottom bar', () => {
  test("A member's flat with recording rights is offered", async () => {
    await grantPlus('annika')
    await giveMattiTheRight()

    const options = await getNewTransactionOptions(deps('matti'))

    expect(options.owned.map((o) => o.id)).toEqual([flat])
  })

  test('A member without the right is not offered the flat', async () => {
    await grantPlus('annika')

    expect(await getNewTransactionOptions(deps('matti'))).toMatchObject({
      owned: [],
      hasFlats: true,
      recordsReadOnly: false,
    })
  })

  test('A member whose flat is read-only for its owners is told why', async () => {
    // Annika, the flat's only owner, has two flats and no Plus: both are
    // read-only for her, so the flat is for Matti too.
    await env.DB.prepare(
      "DELETE FROM property_access WHERE user_id = 'jussi'",
    ).run()
    await grantPlus('annika')
    await propertyRepository(db).create(
      'annika',
      {
        streetAddress: 'Koivupolku 7 A 4',
        postcode: '00100',
        city: 'Helsinki',
        roomCount: 1,
        floorArea: 310,
      },
      now,
      '2025-03-01',
    )
    await removePlus('annika')
    await giveMattiTheRight()

    expect(await getNewTransactionOptions(deps('matti'))).toMatchObject({
      owned: [],
      hasFlats: true,
      ownsReadOnly: false,
      recordsReadOnly: true,
    })
  })

  test('only owned flats are offered', async () => {
    const options = await getNewTransactionOptions(deps('matti'))
    expect(options).toMatchObject({ owned: [], hasFlats: true })
    const owner = await getNewTransactionOptions(deps('annika'))
    expect(owner.owned.map((flatOption) => flatOption.id)).toEqual([flat])
  })

  test('An archived flat is not offered', async () => {
    await propertyRepository(db).setArchived('annika', flat, new Date())

    const options = await getNewTransactionOptions(deps('annika'))

    expect(options.owned).toEqual([])
  })

  test('A user whose owned flats are all archived', async () => {
    const repository = propertyRepository(db)
    // Matti is a member of Annika's flat: archiving it he owns none.
    await repository.setArchived('matti', flat, now)
    expect(await getNewTransactionOptions(deps('matti'))).toMatchObject({
      owned: [],
      ownsArchived: false,
    })
    await repository.setArchived('matti', flat, null)
    const own = await repository.create(
      'matti',
      {
        streetAddress: 'Koivupolku 7 A 4',
        postcode: '00100',
        city: 'Helsinki',
        roomCount: 1,
        floorArea: 310,
      },
      now,
      '2025-03-01',
    )
    await repository.setArchived('matti', own.id, now)

    const options = await getNewTransactionOptions(deps('matti'))

    expect(options).toMatchObject({
      owned: [],
      hasFlats: true,
      ownsArchived: true,
    })
  })
  test('Every owned flat is read-only', async () => {
    await grantPlus('annika')
    await propertyRepository(db).create(
      'annika',
      {
        streetAddress: 'Koivupolku 7 A 4',
        postcode: '00100',
        city: 'Helsinki',
        roomCount: 1,
        floorArea: 310,
      },
      now,
      '2025-03-01',
    )
    await removePlus('annika')

    expect(await getNewTransactionOptions(deps('annika'))).toMatchObject({
      owned: [],
      ownsReadOnly: true,
      ownsArchived: false,
    })
    expect(
      (await getNewTransactionOptions(deps('annika'), flat)).fixed,
    ).toBeNull()
  })

  test('A read-only flat is not offered', async () => {
    await grantPlus('annika')
    const other = await propertyRepository(db).create(
      'annika',
      {
        streetAddress: 'Koivupolku 7 A 4',
        postcode: '00100',
        city: 'Helsinki',
        roomCount: 1,
        floorArea: 310,
      },
      now,
      '2025-03-01',
    )
    await removePlus('annika')
    await planRepository(db).chooseActive('annika', flat, now)

    const options = await getNewTransactionOptions(deps('annika'))

    expect(options.owned.map((option) => option.id)).toEqual([flat])
    expect(options.ownsReadOnly).toBe(false)
    expect(
      (await getNewTransactionOptions(deps('annika'), other.id)).fixed,
    ).toBeNull()
  })
})

describe('Which flats a receipt is read on', () => {
  test('A co-owner’s flat covered by another’s Plus is readable', async () => {
    await grantPlus('annika')

    const options = await getNewTransactionOptions(deps('jussi'))

    expect(options.owned.map((o) => o.id)).toEqual([flat])
    expect(options.readable).toEqual([flat])
    expect(options.aiOn).toBe(true)
    expect(options.readingOn).toBe(true)
    await readingChoiceRepository(db).set('annika', false, now)
    expect((await getNewTransactionOptions(deps('annika'))).readingOn).toBe(
      false,
    )
  })

  test('a flat no Plus covers is offered but not readable', async () => {
    // Annika has one flat and no Plus: she may record on it, nothing is read.
    const options = await getNewTransactionOptions(deps('annika'))

    expect(options.owned.map((o) => o.id)).toEqual([flat])
    expect(options.readable).toEqual([])
  })

  test('a flat’s own page is readable when covered', async () => {
    await grantPlus('annika')

    const options = await getNewTransactionOptions(deps('annika'), flat)

    expect(options.readable).toEqual([flat])
  })

  test('nothing is readable when AI is off', async () => {
    await grantPlus('annika')

    const options = await getNewTransactionOptions(
      { ...deps('annika'), aiOn: false },
      flat,
    )

    expect(options.readable).toEqual([])
    expect(options.aiOn).toBe(false)
  })
})

describe('Archiving a flat', () => {
  test("An archived flat's own new entry form keeps the flat", async () => {
    // With Plus: on the free tier an archived flat is read-only.
    await grantPlus('annika')
    await propertyRepository(db).setArchived('annika', flat, new Date())

    const options = await getNewTransactionOptions(deps('annika'), flat)

    expect(options.owned).toEqual([])
    expect(options.fixed?.id).toBe(flat)
    // Only an owner gets the flat fixed.
    const member = await getNewTransactionOptions(deps('matti'), flat)
    expect(member.fixed).toBeNull()
  })
})

describe('Water charge entries are warned about', () => {
  test('everyone with access gets the count and the total', async () => {
    await createTransaction(
      deps('annika'),
      flat,
      {
        type: 'income',
        category: 'tenant_water_charge',
        improvementDeduction: null,
        amount: 4400,
        date: '2026-02-05',
        note: null,
      },
      null,
    )
    for (const user of ['annika', 'matti']) {
      expect(
        await getEntriesSince(
          deps(user),
          flat,
          'tenant_water_charge',
          '2026-01-01',
        ),
      ).toEqual({ ok: true, count: 1, total: 4400 })
    }
  })

  test('a stranger gets not found', async () => {
    await addTestUser('outsider')
    expect(
      await getEntriesSince(
        deps('outsider'),
        flat,
        'tenant_water_charge',
        '2026-01-01',
      ),
    ).toEqual({ ok: false, reason: 'property_not_found' })
  })
})

describe("Recording a flat's changes", () => {
  test('an entry added and deleted on a covered flat is recorded with the entry as subject', async () => {
    await grantPlus('annika')
    const id = await created('annika', null)
    await deleteTransaction(deps('annika'), flat, id)

    expect(await recordedChanges(flat)).toEqual([
      ['transaction.created', id, 'annika'],
      ['transaction.deleted', id, 'annika'],
    ])
  })

  test('nothing is recorded on a flat Plus does not cover', async () => {
    await created('annika', null)

    expect(await recordedChanges(flat)).toEqual([])
  })
})

describe('The entries as a table on wide screens', () => {
  test('the list says who logged each entry and which are your own', async () => {
    await createTransaction(deps('annika'), flat, repair, null)
    const own = await getTransactions(deps('annika'), flat, 2026)
    expect(own.ok && own.entries).toMatchObject([
      { createdBy: { id: 'annika' }, loggedByYou: true },
    ])
    const other = await getTransactions(deps('jussi'), flat, 2026)
    expect(other.ok && other.entries).toMatchObject([
      { createdBy: { id: 'annika' }, loggedByYou: false },
    ])
  })
})
