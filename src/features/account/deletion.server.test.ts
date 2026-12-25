import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { changeRepository } from '#/features/change-history/change.repository.server'
import { userRepository } from '#/features/authentication/user.repository.server'
import { documentRepository } from '#/features/documents/document.repository.server'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { billingRepository } from '#/features/plus-subscription/billing.repository.server'
import type { PropertyDetails } from '#/features/properties/property'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { transactionRepository } from '#/features/transactions/transaction.repository.server'
import { EmailError } from '#/server/email/email'
import { session, verification } from '#/server/db/schema'
import {
  createFakeBilling,
  fakeProvider,
} from '#/server/platform/billing-fake.server'
import { createDb } from '#/server/platform/db.server'
import { consumeLimit } from '#/server/platform/limits.server'
import {
  createCaptureLogger,
  type LogLine,
} from '#/server/platform/logger.server'
import {
  capturedEmails,
  createCaptureSender,
} from '#/server/platform/mailer.server'
import { createR2Storage } from '#/server/platform/storage.server'
import { testBrowser, type TestBrowser } from '#/test/auth-browser.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import {
  accountDeletion,
  deleteAccount,
  requestDeletionCode,
  type AccountDeletionDeps,
} from './deletion.server'

const db = createDb(env.DB)
const storage = createR2Storage(env.FILES)
const now = new Date(Date.UTC(2026, 10, 19, 12, 0, 0))
let lines: LogLine[] = []

const flatDetails = (streetAddress: string): PropertyDetails => ({
  streetAddress,
  postcode: '33100',
  city: 'Tampere',
  roomCount: 2,
  floorArea: 485,
})

function deps(
  userId: string,
  browser: TestBrowser,
  overrides: Partial<AccountDeletionDeps> = {},
): AccountDeletionDeps {
  const capture = createCaptureLogger()
  lines = capture.lines
  return {
    userId,
    email: `${userId}@example.com`,
    locale: 'fi',
    auth: browser.auth,
    sendEmail: createCaptureSender({ log: false }),
    log: capture.log,
    consumeLimit: (key, rule) => consumeLimit(db, key, rule, now),
    appUrl: 'https://kotivalo.example',
    db,
    properties: propertyRepository(db),
    users: userRepository(db),
    storage,
    billing: createFakeBilling(),
    subscriptions: billingRepository(db),
    now: () => now,
    ...overrides,
  }
}

/** The code in the last email sent to the user. */
function lastCode(userId: string): string {
  const email = capturedEmails
    .all()
    .filter((e) => e.to === `${userId}@example.com`)
    .at(-1)
  const code = email?.text.match(/^\d{6}$/m)?.[0]
  if (code === undefined) {
    throw new Error('No code was sent')
  }
  return code
}

const wrongOf = (code: string) => (code === '000000' ? '111111' : '000000')

/** Signs the user in, so the account has a session. */
async function signIn(userId: string): Promise<TestBrowser> {
  const browser = testBrowser(db)
  const email = `${userId}@example.com`
  await browser.auth.signInWithCode(
    email,
    await browser.auth.createSignInCode(email),
    'fi',
  )
  return browser
}

/** Requests a deletion code and gives it. */
async function requestCode(userId: string, browser: TestBrowser) {
  await requestDeletionCode(deps(userId, browser))
  return lastCode(userId)
}

const count = async (table: string, where = '1 = 1', ...values: string[]) =>
  (
    await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where}`)
      .bind(...values)
      .first<{ n: number }>()
  )?.n

const flatExists = async (id: string) =>
  (await count('properties', 'id = ?', id)) === 1

async function addFlat(ownerId: string, streetAddress: string) {
  return (
    await propertyRepository(db).create(
      ownerId,
      flatDetails(streetAddress),
      now,
      '2022-06-12',
    )
  ).id
}

/** `ownerId` and Jussi at 50 % each from 2025-03-01. */
async function coOwn(propertyId: string, ownerId: string) {
  await env.DB.prepare(
    "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'jussi', 'member', 0)",
  )
    .bind(propertyId)
    .run()
  await ownershipRepository(db).change({
    propertyId,
    actorId: ownerId,
    currentStart: '2022-06-12',
    from: '2025-03-01',
    reason: 'sale',
    split: [
      { userId: ownerId, share: 5000 },
      { userId: 'jussi', share: 5000 },
    ],
    removeAccess: [],
  })
}

let n = 0
/** An expense with a receipt, and a document, in the flat; their keys. */
async function addFiles(userId: string, propertyId: string) {
  n += 1
  const receiptKey = `receipts/test-${String(n)}`
  const documentKey = `attachments/test-${String(n)}`
  await storage.put(receiptKey, new Uint8Array([1, 2, 3]), 'image/jpeg')
  await storage.put(documentKey, new Uint8Array([4, 5, 6]), 'application/pdf')
  await transactionRepository(db).create(
    userId,
    propertyId,
    {
      type: 'expense',
      category: 'annual_repair',
      amount: 14550,
      date: '2026-11-12',
      note: null,
      improvementDeduction: null,
    },
    {
      key: receiptKey,
      contentType: 'image/jpeg',
      size: 3,
      filename: 'kuitti.jpg',
    },
    now,
  )
  await documentRepository(db).add(
    userId,
    propertyId,
    {
      kind: 'housing_company',
      category: 'financial_statement',
      name: 'Tilinpäätös 2025',
      date: '2026-04-28',
      tenancyId: null,
    },
    {
      key: documentKey,
      contentType: 'application/pdf',
      size: 3,
      filename: 'tilinpaatos.pdf',
    },
    now,
  )
  return { receiptKey, documentKey }
}

beforeEach(async () => {
  capturedEmails.clear()
  fakeProvider.reset()
  await emptyTables(
    'rate_limit',
    'push_subscriptions',
    'sent_reminders',
    'plus_billing',
    'plus_subscriptions',
    'verification',
    'session',
    'account',
    'receipts',
    'transactions',
    'property_documents',
    'ownership_periods',
    'property_invitations',
    'property_access',
    'properties',
    'user',
  )
  await addTestUser('annika')
  await addTestUser('jussi')
  await addTestUser('liisa')
  // Several flats of one owner: Plus lifts the free tier's limit.
  await grantPlus('annika')
  await env.DB.prepare(
    "UPDATE user SET name = 'Annika' WHERE id = 'annika'",
  ).run()
  await env.DB.prepare(
    "UPDATE user SET name = 'Jussi' WHERE id = 'jussi'",
  ).run()
})

describe("Deleting one's account", () => {
  test('The page lists the flats that go and the flats that stay', async () => {
    const browser = await signIn('annika')
    await addFlat('annika', 'Mäntytie 9 A 2')
    const shared = await addFlat('annika', 'Kuusikuja 3 B 12')
    await coOwn(shared, 'annika')
    const jussis = await addFlat('jussi', 'Koivupolku 7 A 4')
    await env.DB.prepare(
      "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'annika', 'member', 0)",
    )
      .bind(jussis)
      .run()

    expect(await accountDeletion(deps('annika', browser))).toEqual({
      deleted: ['Mäntytie 9 A 2'],
      staying: ['Koivupolku 7 A 4', 'Kuusikuja 3 B 12'],
    })
  })

  test('A user without flats', async () => {
    const browser = await signIn('liisa')

    expect(await accountDeletion(deps('liisa', browser))).toEqual({
      deleted: [],
      staying: [],
    })
  })

  test('the lists include archived flats', async () => {
    const browser = await signIn('annika')
    const archived = await addFlat('annika', 'Mäntytie 9 A 2')
    await env.DB.prepare(
      'UPDATE property_access SET archived_at = ? WHERE property_id = ?',
    )
      .bind(now.getTime(), archived)
      .run()

    expect((await accountDeletion(deps('annika', browser))).deleted).toEqual([
      'Mäntytie 9 A 2',
    ])
  })
})

describe('Confirming the account deletion with an emailed code', () => {
  test('Deleting with the emailed code', async () => {
    const browser = await signIn('annika')
    const code = await requestCode('annika', browser)

    expect(code).toMatch(/^\d{6}$/)
    expect(await deleteAccount(deps('annika', browser), code)).toEqual({
      ok: true,
    })
    expect(await browser.auth.getSession()).toBeNull()
    expect(
      await env.DB.prepare('SELECT deleted_at FROM user WHERE id = ?')
        .bind('annika')
        .first(),
    ).toEqual({ deleted_at: now.getTime() })
  })

  test('A wrong code deletes nothing', async () => {
    const browser = await signIn('annika')
    const flat = await addFlat('annika', 'Mäntytie 9 A 2')
    const code = await requestCode('annika', browser)

    expect(await deleteAccount(deps('annika', browser), wrongOf(code))).toEqual(
      { ok: false, reason: 'code_wrong' },
    )

    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'info',
        event: 'account.deletion_refused',
        reason: 'code_wrong',
      }),
    )
    expect(await flatExists(flat)).toBe(true)
    expect(await browser.auth.getSession()).not.toBeNull()
    expect(await count('user', 'deleted_at IS NOT NULL')).toBe(0)
  })

  test('An expired code deletes nothing', async () => {
    const browser = await signIn('annika')
    const flat = await addFlat('annika', 'Mäntytie 9 A 2')
    const code = await requestCode('annika', browser)
    await db
      .update(verification)
      .set({ expiresAt: new Date(Date.now() - 1000) })

    expect(await deleteAccount(deps('annika', browser), code)).toEqual({
      ok: false,
      reason: 'code_expired',
    })
    expect(await flatExists(flat)).toBe(true)
    expect(await count('user', 'deleted_at IS NOT NULL')).toBe(0)
  })

  test("A sign-in code doesn't delete the account", async () => {
    const browser = await signIn('annika')
    const flat = await addFlat('annika', 'Mäntytie 9 A 2')
    const signInCode = await browser.auth.createSignInCode('annika@example.com')

    expect(await deleteAccount(deps('annika', browser), signInCode)).toEqual({
      ok: false,
      reason: 'code_wrong',
    })
    expect(await flatExists(flat)).toBe(true)
    expect(await count('user', 'deleted_at IS NOT NULL')).toBe(0)
  })

  test("A deletion code doesn't sign in", async () => {
    const browser = await signIn('annika')
    const code = await requestCode('annika', browser)

    expect(
      await testBrowser(db).auth.signInWithCode(
        'annika@example.com',
        code,
        'fi',
      ),
    ).toEqual({ ok: false, failure: 'code_wrong' })
  })

  test('The fourth code request in an hour is refused', async () => {
    const browser = await signIn('annika')
    for (let i = 0; i < 3; i++) {
      expect(await requestDeletionCode(deps('annika', browser))).toEqual({
        ok: true,
      })
    }
    capturedEmails.clear()

    expect(await requestDeletionCode(deps('annika', browser))).toEqual({
      ok: false,
      reason: 'limit_reached',
    })
    expect(capturedEmails.all()).toHaveLength(0)
    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'warn',
        event: 'account.deletion_limit_reached',
      }),
    )
  })

  test("the code email is in the account's language, and the line has no address or code", async () => {
    const browser = await signIn('annika')
    const withLanguage = deps('annika', browser, { locale: 'sv' })

    await requestDeletionCode(withLanguage)

    const email = capturedEmails.last()
    expect(email?.subject).toBe(
      `${lastCode('annika')} är koden för att radera ditt Kotivalo-konto`,
    )
    expect(lines).toEqual([
      expect.objectContaining({ event: 'account.deletion_code_requested' }),
    ])
    expect(JSON.stringify(lines)).not.toContain('annika@example.com')
    expect(JSON.stringify(lines)).not.toContain(lastCode('annika'))
  })

  test('a failed email is told with the sign-in reasons and logged at error', async () => {
    const browser = await signIn('annika')
    const failing = deps('annika', browser, {
      sendEmail: () => Promise.reject(new EmailError('quota', 'limit')),
    })

    expect(await requestDeletionCode(failing)).toEqual({
      ok: false,
      reason: 'email_quota',
    })
    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'error',
        event: 'account.deletion_code_email_failed',
        failure: 'quota',
      }),
    )
  })
})

describe('Flats nobody else has owned go with the account', () => {
  test('A flat nobody else owned is deleted with its files', async () => {
    const browser = await signIn('annika')
    const flat = await addFlat('annika', 'Mäntytie 9 A 2')
    await env.DB.prepare(
      "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'jussi', 'member', 0)",
    )
      .bind(flat)
      .run()
    const { receiptKey, documentKey } = await addFiles('annika', flat)
    const code = await requestCode('annika', browser)

    await deleteAccount(deps('annika', browser), code)

    expect(await flatExists(flat)).toBe(false)
    expect(
      await propertyRepository(db).findForUser('jussi', flat),
    ).toBeUndefined()
    expect(await storage.get(receiptKey)).toBeNull()
    expect(await storage.get(documentKey)).toBeNull()
    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'info',
        event: 'account.deleted',
        propertyIds: flat,
      }),
    )
  })

  test('A co-owned flat stays', async () => {
    const browser = await signIn('annika')
    const flat = await addFlat('annika', 'Kuusikuja 3 B 12')
    await coOwn(flat, 'annika')
    const { receiptKey, documentKey } = await addFiles('annika', flat)
    const code = await requestCode('annika', browser)

    await deleteAccount(deps('annika', browser), code)

    expect(await flatExists(flat)).toBe(true)
    expect(await count('transactions', 'property_id = ?', flat)).toBe(1)
    expect(await count('ownership_periods', 'property_id = ?', flat)).toBe(3)
    expect(await storage.get(receiptKey)).not.toBeNull()
    expect(await storage.get(documentKey)).not.toBeNull()
    expect(
      await propertyRepository(db).findForUser('jussi', flat),
    ).toBeDefined()
  })

  test('A flat someone else owned before stays', async () => {
    const browser = await signIn('annika')
    const flat = await addFlat('annika', 'Kuusikuja 3 B 12')
    await coOwn(flat, 'annika')
    await ownershipRepository(db).change({
      propertyId: flat,
      actorId: 'annika',
      currentStart: '2025-03-01',
      from: '2026-01-01',
      reason: 'sale',
      split: [{ userId: 'annika', share: 10000 }],
      removeAccess: ['jussi'],
    })
    const code = await requestCode('annika', browser)

    await deleteAccount(deps('annika', browser), code)

    expect(await flatExists(flat)).toBe(true)
    expect(
      await count(
        'ownership_periods',
        "property_id = ? AND user_id = 'jussi' AND share = 5000",
        flat,
      ),
    ).toBe(1)
  })

  test('A flat the user is a member of stays', async () => {
    const browser = await signIn('annika')
    const flat = await addFlat('jussi', 'Koivupolku 7 A 4')
    await env.DB.prepare(
      "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'annika', 'member', 0)",
    )
      .bind(flat)
      .run()
    const code = await requestCode('annika', browser)

    await deleteAccount(deps('annika', browser), code)

    expect(await flatExists(flat)).toBe(true)
    expect(await count('property_access', 'property_id = ?', flat)).toBe(1)
    expect((await ownershipRepository(db).history(flat)).periods).toHaveLength(
      1,
    )
  })

  test('A flat that gets another owner between opening the page and the deletion stays', async () => {
    const browser = await signIn('annika')
    const flat = await addFlat('annika', 'Mäntytie 9 A 2')
    const code = await requestCode('annika', browser)
    const stale = deps('annika', browser)
    // The page said the flat goes; then Jussi got a share.
    await coOwn(flat, 'annika')
    stale.properties = {
      ...stale.properties,
      soleOwnedIds: () => Promise.resolve([flat]),
    }

    await deleteAccount(stale, code)

    expect(await flatExists(flat)).toBe(true)
    expect(lines).toContainEqual(
      expect.objectContaining({ event: 'account.deleted', propertyIds: '' }),
    )
  })

  test('a failed file delete is logged and the account is still deleted', async () => {
    const browser = await signIn('annika')
    const flat = await addFlat('annika', 'Mäntytie 9 A 2')
    await addFiles('annika', flat)
    const code = await requestCode('annika', browser)
    const failing = deps('annika', browser, {
      storage: {
        ...storage,
        deleteMany: () => Promise.reject(new Error('R2 is down')),
      },
    })

    expect(await deleteAccount(failing, code)).toEqual({ ok: true })

    expect(await flatExists(flat)).toBe(false)
    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'error',
        event: 'account.file_delete_failed',
        count: 2,
      }),
    )
  })
})

describe('The deleted account is anonymised', () => {
  test('Every device is signed out', async () => {
    const first = await signIn('annika')
    const second = await signIn('annika')
    const code = await requestCode('annika', first)

    await deleteAccount(deps('annika', first), code)

    expect(await second.auth.getSession()).toBeNull()
    expect(await db.select().from(session)).toHaveLength(0)
  })

  test('The same address starts a new account', async () => {
    const browser = await signIn('annika')
    const flat = await addFlat('annika', 'Kuusikuja 3 B 12')
    await coOwn(flat, 'annika')
    const code = await requestCode('annika', browser)
    await deleteAccount(deps('annika', browser), code)

    const again = testBrowser(db)
    const result = await again.auth.signInWithCode(
      'annika@example.com',
      await again.auth.createSignInCode('annika@example.com'),
      'fi',
    )

    expect(result.ok && result.user.id).not.toBe('annika')
    expect(result.ok && result.user.name).toBe('')
    const created = result.ok ? result.user.id : ''
    expect(await propertyRepository(db).listForUser(created)).toEqual([])
    const { names } = await ownershipRepository(db).history(flat)
    expect(names).toEqual({ annika: null, jussi: 'Jussi' })
  })

  test('Invitations go with the account', async () => {
    const browser = await signIn('annika')
    const kuusikuja = await addFlat('annika', 'Kuusikuja 3 B 12')
    const koivupolku = await addFlat('jussi', 'Koivupolku 7 A 4')
    await env.DB.prepare(
      "INSERT INTO property_invitations (id, property_id, email, invited_by, created_at, expires_at) VALUES ('from-annika', ?, 'liisa@example.com', 'annika', 0, ?), ('to-annika', ?, 'annika@example.com', 'jussi', 0, ?)",
    )
      .bind(kuusikuja, now.getTime() + 1000, koivupolku, now.getTime() + 1000)
      .run()
    const code = await requestCode('annika', browser)

    await deleteAccount(deps('annika', browser), code)

    expect(await count('property_invitations')).toBe(0)
  })

  test('The erased account keeps no name or address', async () => {
    const browser = await signIn('annika')
    const code = await requestCode('annika', browser)

    await deleteAccount(deps('annika', browser), code)

    expect(
      await env.DB.prepare(
        'SELECT name, email, image, email_verified, deleted_at FROM user WHERE id = ?',
      )
        .bind('annika')
        .first(),
    ).toEqual({
      name: '',
      email: 'deleted-annika@deleted.invalid',
      image: null,
      email_verified: 0,
      deleted_at: now.getTime(),
    })
    expect(await count('session', 'user_id = ?', 'annika')).toBe(0)
    expect(await count('account', 'user_id = ?', 'annika')).toBe(0)
    expect(
      await count('verification', "identifier LIKE '%annika@example.com'"),
    ).toBe(0)
  })

  test('An unfinished email change goes with the account', async () => {
    const browser = await signIn('annika')
    const other = await signIn('jussi')
    await browser.auth.createEmailChangeCode('annika@example.com')
    await browser.auth.createNewEmailCode('annika', 'annika.uusi@example.com')
    await other.auth.createNewEmailCode('jussi', 'jussi.uusi@example.com')
    const code = await requestCode('annika', browser)

    await deleteAccount(deps('annika', browser), code)

    expect(await count('verification', "identifier LIKE '%annika%'")).toBe(0)
    expect(
      await count('verification', "identifier LIKE 'change-email-otp-jussi:%'"),
    ).toBe(1)
  })

  test('The record of sent reminders goes with the account', async () => {
    const browser = await signIn('annika')
    const flat = await addFlat('annika', 'Kuusikuja 3 B 12')
    await coOwn(flat, 'annika')
    for (const userId of ['annika', 'jussi']) {
      await env.DB.prepare(
        `INSERT INTO sent_reminders (id, user_id, property_id, kind, subject, first_sent_on)
         VALUES (?, ?, ?, 'rent_late', 'tenancy:2027-01', '2027-01-06')`,
      )
        .bind(`sr-${userId}`, userId, flat)
        .run()
    }
    const code = await requestCode('annika', browser)

    await deleteAccount(deps('annika', browser), code)

    expect(await count('sent_reminders', 'user_id = ?', 'annika')).toBe(0)
    expect(await count('sent_reminders', 'user_id = ?', 'jussi')).toBe(1)
  })

  test('The push subscriptions go with the account', async () => {
    const browser = await signIn('annika')
    for (const [id, userId] of [
      ['annika-phone', 'annika'],
      ['annika-laptop', 'annika'],
      ['jussi-phone', 'jussi'],
    ]) {
      await env.DB.prepare(
        `INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, created_at)
         VALUES (?, ?, ?, 'k', 'a', 0)`,
      )
        .bind(id, userId, `https://fcm.googleapis.com/fcm/send/${id}`)
        .run()
    }
    const code = await requestCode('annika', browser)

    await deleteAccount(deps('annika', browser), code)

    expect(await count('push_subscriptions', 'user_id = ?', 'annika')).toBe(0)
    expect(await count('push_subscriptions', 'user_id = ?', 'jussi')).toBe(1)
  })

  test("The deleted account's changes stay", async () => {
    const browser = await signIn('annika')
    const flat = await addFlat('annika', 'Kuusikuja 3 B 12')
    await coOwn(flat, 'annika')
    const changes = changeRepository(db)
    await changes.record({
      propertyId: flat,
      actorId: 'annika',
      kind: 'transaction.created',
      subjectId: null,
      at: now,
    })
    const code = await requestCode('annika', browser)

    await deleteAccount(deps('annika', browser), code)

    expect(await changes.latest(flat, { limit: 10 })).toEqual([
      expect.objectContaining({
        kind: 'transaction.created',
        actorId: 'annika',
        actorName: null,
      }),
    ])
  })

  test('the log line of the deletion has no personal data', async () => {
    const browser = await signIn('annika')
    const code = await requestCode('annika', browser)

    await deleteAccount(deps('annika', browser), code)

    expect(JSON.stringify(lines)).not.toContain('annika@example.com')
    expect(JSON.stringify(lines)).not.toContain(code)
  })
})

describe('Holding Kotivalo Plus', () => {
  test('Deleting the account ends Plus', async () => {
    const browser = await signIn('annika')
    await grantPlus('annika')
    await grantPlus('jussi')
    const code = await requestCode('annika', browser)

    await deleteAccount(deps('annika', browser), code)

    expect(await count('plus_subscriptions', 'user_id = ?', 'annika')).toBe(0)
    expect(await count('plus_subscriptions', 'user_id = ?', 'jussi')).toBe(1)
  })
})

describe('The subscription ends with the account', () => {
  /** Annika has paid for a subscription; the app may not have heard of it. */
  async function subscribe() {
    const { customerId } = await createFakeBilling().createCustomer({
      userId: 'annika',
      email: 'annika@example.com',
      locale: 'fi',
    })
    await billingRepository(db).storeCustomer('annika', customerId)
    await createFakeBilling().openCheckout({
      customerId,
      interval: 'year',
      locale: 'fi',
      successUrl: 'https://kotivalo.example/plus/ready',
      cancelUrl: 'https://kotivalo.example/plus',
    })
    fakeProvider.payOpenSession(customerId)
    return customerId
  }
  const statuses = (customerId: string) =>
    fakeProvider.subscriptions(customerId).map((s) => s.status)

  test('Deleting the account ends the subscription', async () => {
    const browser = await signIn('annika')
    const customerId = await subscribe()
    const code = await requestCode('annika', browser)

    expect(await deleteAccount(deps('annika', browser), code)).toEqual({
      ok: true,
    })

    expect(statuses(customerId)).toEqual(['canceled'])
    expect(fakeProvider.subscriptions(customerId)[0].refunded).toBe(0)
    expect(await count('plus_billing')).toBe(0)
  })

  test("The account stays when the subscription can't be ended", async () => {
    const browser = await signIn('annika')
    const customerId = await subscribe()
    const flat = await addFlat('annika', 'Mäntytie 9 A 2')
    const code = await requestCode('annika', browser)
    fakeProvider.fail('unavailable')

    expect(await deleteAccount(deps('annika', browser), code)).toEqual({
      ok: false,
      reason: 'payment_unavailable',
    })

    expect(await count('user', 'email = ?', 'annika@example.com')).toBe(1)
    expect(await flatExists(flat)).toBe(true)
    expect(await count('plus_billing')).toBe(1)
    expect(statuses(customerId)).toEqual(['active'])
    expect(lines.map((line) => line.event)).toContain(
      'plus.end_for_deletion_failed',
    )

    // The same code works once the provider answers again.
    fakeProvider.fail(undefined)
    expect(await deleteAccount(deps('annika', browser), code)).toEqual({
      ok: true,
    })
  })

  test('a payment page left open cannot be paid afterwards', async () => {
    const browser = await signIn('annika')
    const customerId = await subscribe()
    await createFakeBilling().openCheckout({
      customerId,
      interval: 'month',
      locale: 'fi',
      successUrl: 'https://kotivalo.example/plus/ready',
      cancelUrl: 'https://kotivalo.example/plus',
    })
    expect(fakeProvider.openSessions(customerId)).toHaveLength(1)
    const code = await requestCode('annika', browser)

    await deleteAccount(deps('annika', browser), code)

    expect(fakeProvider.openSessions(customerId)).toEqual([])
  })

  test('a wrong code ends nothing', async () => {
    const browser = await signIn('annika')
    const customerId = await subscribe()
    const code = await requestCode('annika', browser)

    await deleteAccount(deps('annika', browser), wrongOf(code))

    expect(statuses(customerId)).toEqual(['active'])
  })
})
