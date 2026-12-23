import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import {
  CODE_REQUEST_LIMITS,
  emailKey,
} from '#/features/authentication/sign-in.server'
import { userRepository } from '#/features/authentication/user.repository.server'
import { billingRepository } from '#/features/plus-subscription/billing.repository.server'
import { pushSubscriptionRepository } from '#/features/reminders/push-subscription.repository.server'
import { EmailError } from '#/server/email/email'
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
import { testBrowser, type TestBrowser } from '#/test/auth-browser.server'
import { addTestUser, emptyTables } from '#/test/users.server'
import {
  changeAccountEmail,
  checkCurrentCode,
  requestCurrentCode,
  requestNewCode,
  type EmailChangeDeps,
} from './email-change.server'

const db = createDb(env.DB)
const now = new Date(Date.UTC(2026, 10, 19, 12, 0, 0))
let lines: LogLine[] = []
/** What runs after the response. */
let background: Promise<unknown>[] = []

beforeEach(async () => {
  capturedEmails.clear()
  fakeProvider.reset()
  background = []
  await emptyTables(
    'rate_limit',
    'push_subscriptions',
    'plus_billing',
    'verification',
    'session',
    'account',
    'user',
  )
  await addTestUser('annika')
  await addTestUser('jussi')
})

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

async function deps(
  userId: string,
  browser: TestBrowser,
  overrides: Partial<EmailChangeDeps> = {},
): Promise<EmailChangeDeps> {
  const capture = createCaptureLogger()
  lines = capture.lines
  const session = await browser.auth.getSession()
  return {
    userId,
    email: session?.user.email ?? `${userId}@example.com`,
    locale: 'fi',
    sessionId: session?.id ?? '',
    auth: browser.auth,
    sendEmail: createCaptureSender({ log: false }),
    log: capture.log,
    consumeLimit: (key, rule) => consumeLimit(db, key, rule, now),
    appUrl: 'https://kotivalo.example',
    db,
    users: userRepository(db),
    pushSubscriptions: pushSubscriptionRepository(db),
    billing: createFakeBilling(),
    subscriptions: billingRepository(db),
    afterResponse: (promise) => {
      background.push(promise)
    },
    ...overrides,
  }
}

/** The code in the last email sent to the address. */
function lastCode(address: string): string {
  const email = capturedEmails
    .all()
    .filter((e) => e.to === address)
    .at(-1)
  const code = email?.text.match(/^\d{6}$/m)?.[0]
  if (code === undefined) {
    throw new Error('No code was sent')
  }
  return code
}

const wrongOf = (code: string) => (code === '000000' ? '111111' : '000000')
const NEW = 'annika.uusi@example.com'

/** Both codes, as the page gets them. */
async function bothCodes(browser: TestBrowser, address = NEW) {
  await requestCurrentCode(await deps('annika', browser))
  const currentCode = lastCode('annika@example.com')
  await requestNewCode(await deps('annika', browser), currentCode, address)
  return { currentCode, newCode: lastCode(address) }
}

const emailOf = async (id: string) =>
  (
    await env.DB.prepare('SELECT email FROM user WHERE id = ?')
      .bind(id)
      .first<{ email: string }>()
  )?.email

const count = async (table: string, where = '1 = 1', ...values: string[]) =>
  (
    await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where}`)
      .bind(...values)
      .first<{ n: number }>()
  )?.n

async function addPush(userId: string, endpoint: string) {
  await env.DB.prepare(
    "INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, created_at) VALUES (?, ?, ?, 'k', 'a', 0)",
  )
    .bind(`id-${endpoint}`, userId, endpoint)
    .run()
}

describe('Changing the account email address', () => {
  test('Changing the address', async () => {
    const browser = await signIn('annika')
    const { currentCode, newCode } = await bothCodes(browser)

    const result = await changeAccountEmail(await deps('annika', browser), {
      currentCode,
      newEmail: NEW,
      newCode,
    })

    expect(result).toEqual({ ok: true })
    expect(await emailOf('annika')).toBe(NEW)
    expect((await browser.auth.getSession())?.user.email).toBe(NEW)
    expect(lines.map((l) => l.event)).toContain('account.email_changed')
    expect(JSON.stringify(lines)).not.toContain('@example.com')
  })
})

describe('Confirming an email change from the current address', () => {
  test('The code goes to the current address', async () => {
    const browser = await signIn('annika')

    expect(await requestCurrentCode(await deps('annika', browser))).toEqual({
      ok: true,
    })

    const sent = capturedEmails
      .all()
      .filter((e) => e.to === 'annika@example.com')
    expect(sent.at(-1)?.text).toContain('tuki@kotivalo.app')
    expect(lastCode('annika@example.com')).toMatch(/^\d{6}$/)
    expect(lines).toContainEqual(
      expect.objectContaining({
        event: 'account.email_change_code_requested',
        code: 'current',
      }),
    )
  })

  test('No code to a new address without the current code', async () => {
    const browser = await signIn('annika')
    await requestCurrentCode(await deps('annika', browser))
    const code = lastCode('annika@example.com')
    capturedEmails.clear()

    for (const given of [wrongOf(code), '']) {
      expect(
        await requestNewCode(
          await deps('annika', browser),
          given,
          'vieras@example.com',
        ),
      ).toEqual({ ok: false, code: 'current', reason: 'code_wrong' })
    }

    expect(capturedEmails.all()).toEqual([])
  })

  test('An expired current code stops the change', async () => {
    const browser = await signIn('annika')
    const { currentCode, newCode } = await bothCodes(browser)
    await env.DB.prepare(
      "UPDATE verification SET expires_at = ? WHERE identifier = 'change-email-otp-annika@example.com'",
    )
      .bind(Date.now() - 1000)
      .run()

    expect(
      await changeAccountEmail(await deps('annika', browser), {
        currentCode,
        newEmail: NEW,
        newCode,
      }),
    ).toEqual({ ok: false, code: 'current', reason: 'code_expired' })
    expect(await emailOf('annika')).toBe('annika@example.com')
  })

  test('A wrong current code is checked without being used up', async () => {
    const browser = await signIn('annika')
    await requestCurrentCode(await deps('annika', browser))
    const code = lastCode('annika@example.com')

    expect(await checkCurrentCode(await deps('annika', browser), code)).toEqual(
      { ok: true },
    )
    expect(await checkCurrentCode(await deps('annika', browser), code)).toEqual(
      { ok: true },
    )
  })
})

describe('Confirming the new email address', () => {
  test('The current address is not a new one', async () => {
    const browser = await signIn('annika')
    await requestCurrentCode(await deps('annika', browser))
    const code = lastCode('annika@example.com')
    capturedEmails.clear()

    expect(
      await requestNewCode(
        await deps('annika', browser),
        code,
        'annika@example.com',
      ),
    ).toEqual({ ok: false, code: 'new', reason: 'email_unchanged' })
    expect(capturedEmails.all()).toEqual([])
  })

  test('A failed email to the new address is told and logged at error', async () => {
    const browser = await signIn('annika')
    await requestCurrentCode(await deps('annika', browser))
    const code = lastCode('annika@example.com')

    const failing = await deps('annika', browser, {
      sendEmail: () => Promise.reject(new EmailError('quota', 'limit')),
    })
    expect(await requestNewCode(failing, code, NEW)).toEqual({
      ok: false,
      code: 'new',
      reason: 'email_quota',
    })
    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'error',
        event: 'account.email_change_code_email_failed',
        failure: 'quota',
      }),
    )
  })
})

describe('A new email address that already has an account', () => {
  test('The address has an account', async () => {
    const browser = await signIn('annika')
    const jussi = await signIn('jussi')
    const { currentCode, newCode } = await bothCodes(
      browser,
      'jussi@example.com',
    )

    expect(
      await changeAccountEmail(await deps('annika', browser), {
        currentCode,
        newEmail: 'jussi@example.com',
        newCode,
      }),
    ).toEqual({ ok: false, code: 'new', reason: 'email_in_use' })
    expect(await emailOf('annika')).toBe('annika@example.com')
    expect((await jussi.auth.getSession())?.user.email).toBe(
      'jussi@example.com',
    )
  })

  test("Asking for the code doesn't reveal the account", async () => {
    const browser = await signIn('annika')
    await requestCurrentCode(await deps('annika', browser))
    const currentCode = lastCode('annika@example.com')
    const taken = await requestNewCode(
      await deps('annika', browser),
      currentCode,
      'jussi@example.com',
    )
    const free = await requestNewCode(
      await deps('annika', browser),
      currentCode,
      'uusi@example.com',
    )

    expect(taken).toEqual(free)
    const [a, b] = ['jussi@example.com', 'uusi@example.com'].map((to) =>
      capturedEmails.all().find((e) => e.to === to),
    )
    expect(a?.subject.replace(/\d{6}/, '#')).toBe(
      b?.subject.replace(/\d{6}/, '#'),
    )
    expect(a?.text.replace(/\d{6}/, '#')).toBe(b?.text.replace(/\d{6}/, '#'))
  })
})

describe('Other devices are signed out after an email change', () => {
  test('The other device is signed out', async () => {
    const phone = await signIn('annika')
    const laptop = await signIn('annika')
    const { currentCode, newCode } = await bothCodes(phone)

    await changeAccountEmail(await deps('annika', phone), {
      currentCode,
      newEmail: NEW,
      newCode,
    })

    expect(await laptop.auth.getSession()).toBeNull()
    expect((await phone.auth.getSession())?.user.email).toBe(NEW)
  })

  test('Notifications continue only on this device', async () => {
    const phone = await signIn('annika')
    await addPush('annika', 'https://push.example/phone')
    await addPush('annika', 'https://push.example/laptop')
    await addPush('jussi', 'https://push.example/jussi')
    const { currentCode, newCode } = await bothCodes(phone)

    await changeAccountEmail(await deps('annika', phone), {
      currentCode,
      newEmail: NEW,
      newCode,
      pushEndpoint: 'https://push.example/phone',
    })

    const left = await env.DB.prepare(
      'SELECT endpoint FROM push_subscriptions ORDER BY endpoint',
    ).all()
    expect(left.results.map((r) => r.endpoint)).toEqual([
      'https://push.example/jussi',
      'https://push.example/phone',
    ])
  })

  test('A device without notifications keeps none of them', async () => {
    const laptop = await signIn('annika')
    await addPush('annika', 'https://push.example/phone')
    const { currentCode, newCode } = await bothCodes(laptop)

    await changeAccountEmail(await deps('annika', laptop), {
      currentCode,
      newEmail: NEW,
      newCode,
    })

    expect(await count('push_subscriptions', 'user_id = ?', 'annika')).toBe(0)
  })

  test('Codes sent to the old address stop working', async () => {
    const browser = await signIn('annika')
    const deletionCode =
      await browser.auth.createDeletionCode('annika@example.com')
    const { currentCode, newCode } = await bothCodes(browser)

    await changeAccountEmail(await deps('annika', browser), {
      currentCode,
      newEmail: NEW,
      newCode,
    })

    expect(
      await browser.auth.checkDeletionCode('annika@example.com', deletionCode),
    ).toEqual({ ok: false, failure: 'code_wrong' })
    expect(
      await count('verification', "identifier LIKE '%annika@example.com'"),
    ).toBe(0)
    expect(await count('verification', "identifier LIKE '%annika:%'")).toBe(0)
  })

  test('The sign-out fails after the change', async () => {
    const browser = await signIn('annika')
    const { currentCode, newCode } = await bothCodes(browser)
    const base = await deps('annika', browser)

    const result = await changeAccountEmail(
      {
        ...base,
        users: {
          ...base.users,
          afterEmailChangeStatements: () => {
            throw new Error('database failure')
          },
        },
      },
      { currentCode, newEmail: NEW, newCode },
    )

    expect(result).toEqual({ ok: true })
    expect(await emailOf('annika')).toBe(NEW)
    expect(
      capturedEmails.all().filter((e) => e.to === 'annika@example.com').length,
    ).toBeGreaterThan(1)
    const failed = lines.find(
      (l) => l.event === 'account.email_change_cleanup_failed',
    )
    expect(failed).toMatchObject({ level: 'error' })
    expect(JSON.stringify(failed)).not.toContain('@example.com')
  })
})

describe('The notice to the old email address', () => {
  test('The old address is told', async () => {
    const browser = await signIn('annika')
    const { currentCode, newCode } = await bothCodes(browser)
    capturedEmails.clear()

    await changeAccountEmail(await deps('annika', browser), {
      currentCode,
      newEmail: NEW,
      newCode,
    })

    const notice = capturedEmails.all().at(-1)
    expect(notice?.to).toBe('annika@example.com')
    expect(notice?.text).toContain(NEW)
    expect(notice?.text).toContain('tuki@kotivalo.app')
  })

  test('A refused change sends no notice', async () => {
    const browser = await signIn('annika')
    const { currentCode, newCode } = await bothCodes(browser)
    capturedEmails.clear()

    await changeAccountEmail(await deps('annika', browser), {
      currentCode,
      newEmail: NEW,
      newCode: wrongOf(newCode),
    })
    await changeAccountEmail(await deps('annika', browser), {
      currentCode: wrongOf(currentCode),
      newEmail: NEW,
      newCode,
    })

    expect(capturedEmails.all()).toEqual([])
  })

  test("The notice can't be sent", async () => {
    const browser = await signIn('annika')
    const { currentCode, newCode } = await bothCodes(browser)

    const result = await changeAccountEmail(
      await deps('annika', browser, {
        sendEmail: () => Promise.reject(new EmailError('quota', 'limit')),
      }),
      { currentCode, newEmail: NEW, newCode },
    )

    expect(result).toEqual({ ok: true })
    expect(await emailOf('annika')).toBe(NEW)
    const failed = lines.find(
      (l) => l.event === 'account.email_change_notice_failed',
    )
    expect(failed).toMatchObject({ level: 'error', failure: 'quota' })
    expect(JSON.stringify(failed)).not.toContain('@example.com')
  })
})

describe('Limiting email change codes', () => {
  test('The fourth code to the current address is refused', async () => {
    const browser = await signIn('annika')
    for (let i = 0; i < 3; i++) {
      expect(await requestCurrentCode(await deps('annika', browser))).toEqual({
        ok: true,
      })
    }
    capturedEmails.clear()

    expect(await requestCurrentCode(await deps('annika', browser))).toEqual({
      ok: false,
      code: 'current',
      reason: 'limit_reached',
    })
    expect(capturedEmails.all()).toEqual([])
    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'warn',
        event: 'account.email_change_limit_reached',
      }),
    )
  })

  test('The sixth code to new addresses is refused', async () => {
    const browser = await signIn('annika')
    await requestCurrentCode(await deps('annika', browser))
    const code = lastCode('annika@example.com')
    for (let i = 1; i <= 5; i++) {
      expect(
        await requestNewCode(
          await deps('annika', browser),
          code,
          `uusi${String(i)}@example.com`,
        ),
      ).toEqual({ ok: true })
    }
    capturedEmails.clear()

    expect(
      await requestNewCode(
        await deps('annika', browser),
        code,
        'uusi6@example.com',
      ),
    ).toEqual({ ok: false, code: 'new', reason: 'limit_reached' })
    expect(capturedEmails.all()).toEqual([])
  })

  test("Sign-in codes and change codes share the address's limit", async () => {
    const browser = await signIn('annika')
    await requestCurrentCode(await deps('annika', browser))
    const code = lastCode('annika@example.com')
    for (let i = 0; i < CODE_REQUEST_LIMITS.perEmail.max; i++) {
      await consumeLimit(
        db,
        await emailKey(NEW),
        CODE_REQUEST_LIMITS.perEmail,
        now,
      )
    }
    capturedEmails.clear()

    expect(
      await requestNewCode(await deps('annika', browser), code, NEW),
    ).toEqual({ ok: false, code: 'new', reason: 'limit_reached' })
    expect(capturedEmails.all()).toEqual([])
  })
})

describe('The payment provider has the current email address', () => {
  async function changeAddress(fails: boolean) {
    const browser = await signIn('annika')
    const { customerId } = await createFakeBilling().createCustomer({
      userId: 'annika',
      email: 'annika@example.com',
      locale: 'fi',
    })
    await billingRepository(db).storeCustomer('annika', customerId)
    const { currentCode, newCode } = await bothCodes(browser)
    fakeProvider.fail(fails ? 'unavailable' : undefined)
    const result = await changeAccountEmail(await deps('annika', browser), {
      currentCode,
      newEmail: NEW,
      newCode,
    })
    await Promise.all(background)
    return result
  }

  test('The address changes at the provider', async () => {
    expect(await changeAddress(false)).toEqual({ ok: true })

    expect(fakeProvider.customerOf('annika')?.email).toBe(NEW)
  })

  test("The account's change stays when the provider fails", async () => {
    expect(await changeAddress(true)).toEqual({ ok: true })

    expect(await emailOf('annika')).toBe(NEW)
    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'error',
        event: 'plus.customer_email_failed',
      }),
    )
    expect(JSON.stringify(lines)).not.toContain('@example.com')
  })
})
