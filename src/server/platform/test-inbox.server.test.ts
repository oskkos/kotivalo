import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { clientIp } from './context.server'
import { demoTag } from './demo.server'
import {
  createSendEmail,
  OUTBOX_SIZE,
  readOutbox,
  testHooksOpen,
} from './mailer.server'
import { addTestUser, emptyTables } from '#/test/users.server'
import {
  testInboxResponse,
  testOutboxResponse,
  testPlusResponse,
  testRemindersResponse,
  testTermsVersionResponse,
  testWhatsNewResponse,
} from './test-inbox.server'
import { testPushResponse } from './test-push.server'

const post = (query: string) =>
  new Request(`http://localhost/api/test/terms-version?${query}`, {
    method: 'POST',
  })

const termsOf = async (id: string) =>
  env.DB.prepare('SELECT terms_version FROM user WHERE id = ?')
    .bind(id)
    .first<{ terms_version: number | null }>()

beforeEach(async () => {
  await emptyTables('plus_subscriptions', 'user')
  await addTestUser('anna')
})

describe('Test hook for the terms version', () => {
  test('sets the version of the account with that address', async () => {
    const capture = { EMAIL_TRANSPORT: 'capture' }

    expect(
      (
        await testTermsVersionResponse(
          post('email=anna@example.com&version=0'),
          capture,
        )
      ).status,
    ).toBe(204)
    expect((await termsOf('anna'))?.terms_version).toBe(0)

    await testTermsVersionResponse(post('email=anna@example.com'), capture)
    expect((await termsOf('anna'))?.terms_version).toBeNull()
  })

  test('is not found when emails are sent', async () => {
    const response = await testTermsVersionResponse(
      post('email=anna@example.com&version=0'),
      { EMAIL_TRANSPORT: 'resend' },
    )

    expect(response.status).toBe(404)
    expect((await termsOf('anna'))?.terms_version).toBeNull()
  })
})

const postPlus = (query: string) =>
  new Request(`http://localhost/api/test/plus?${query}`, { method: 'POST' })

const hasPlus = async (id: string) =>
  (await env.DB.prepare(
    'SELECT 1 AS one FROM plus_subscriptions WHERE user_id = ?',
  )
    .bind(id)
    .first()) !== null

describe('Test hook for Kotivalo Plus', () => {
  test('grants and removes Plus for the account with that address', async () => {
    const capture = { EMAIL_TRANSPORT: 'capture' }
    await env.DB.exec('DELETE FROM plus_subscriptions')

    expect(
      (await testPlusResponse(postPlus('email=anna@example.com'), capture))
        .status,
    ).toBe(204)
    expect(await hasPlus('anna')).toBe(true)

    await testPlusResponse(postPlus('email=anna@example.com'), capture)
    expect(await hasPlus('anna')).toBe(true)

    await testPlusResponse(
      postPlus('email=anna@example.com&plus=false'),
      capture,
    )
    expect(await hasPlus('anna')).toBe(false)
  })

  test('is not found when emails are sent', async () => {
    const response = await testPlusResponse(
      postPlus('email=anna@example.com'),
      { EMAIL_TRANSPORT: 'resend' },
    )

    expect(response.status).toBe(404)
    expect(await hasPlus('anna')).toBe(false)
  })
})

describe('Test hook for the reminders', () => {
  const postReminders = (query: string) =>
    new Request(`http://localhost:3000/api/test/reminders?${query}`, {
      method: 'POST',
    })
  const capture = { EMAIL_TRANSPORT: 'capture' }

  test('runs the reminders of the account for the day and answers the result', async () => {
    const runs: unknown[] = []

    const response = await testRemindersResponse(
      postReminders('email=anna@example.com&today=2027-01-06'),
      (run) => {
        runs.push(run)
        return Promise.resolve({ sent: 1, leftOver: 0, failed: 0 })
      },
      capture,
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ sent: 1, leftOver: 0, failed: 0 })
    expect(runs).toEqual([
      {
        today: '2027-01-06',
        channel: 'email',
        userId: 'anna',
        appUrl: 'http://localhost:3000',
      },
    ])
  })

  test('runs the push channel with channel=push', async () => {
    const runs: { channel: string }[] = []

    await testRemindersResponse(
      postReminders('email=anna@example.com&today=2027-01-06&channel=push'),
      (run) => {
        runs.push(run)
        return Promise.resolve({})
      },
      capture,
    )

    expect(runs.map((run) => run.channel)).toEqual(['push'])
  })

  test('is not found when emails are sent', async () => {
    let ran = false

    const response = await testRemindersResponse(
      postReminders('email=anna@example.com&today=2027-01-06'),
      () => {
        ran = true
        return Promise.resolve({})
      },
      { EMAIL_TRANSPORT: 'resend' },
    )

    expect(response.status).toBe(404)
    expect(ran).toBe(false)
  })

  test.each([
    ['no day', 'email=anna@example.com'],
    ['a day that is not a date', 'email=anna@example.com&today=tomorrow'],
    ['no address', 'today=2027-01-06'],
    [
      'an unknown channel',
      'email=anna@example.com&today=2027-01-06&channel=sms',
    ],
  ])('refuses %s', async (_name, query) => {
    const response = await testRemindersResponse(
      postReminders(query),
      () => Promise.resolve({}),
      capture,
    )

    expect(response.status).toBe(400)
  })

  test('answers 404 for an address with no account', async () => {
    const response = await testRemindersResponse(
      postReminders('email=nobody@example.com&today=2027-01-06'),
      () => Promise.resolve({}),
      capture,
    )

    expect(response.status).toBe(404)
  })
})

const outbox = { EMAIL_TRANSPORT: 'outbox' }
const annika = 'annika.kotivalo.fi@example.com'

const send = (to: string, subject: string, text = 'Text') =>
  createSendEmail({ ...env, ...outbox })({
    to,
    subject,
    text,
    html: `<p>${text}</p>`,
  })

const inbox = (to: string) =>
  new Request(`http://localhost/api/test/inbox?to=${encodeURIComponent(to)}`)

describe('Signing in on staging through the outbox', () => {
  beforeEach(async () => {
    await env.FILES.delete('outbox/messages.json')
  })

  test('The outbox keeps the 20 latest emails', async () => {
    for (let n = 1; n <= OUTBOX_SIZE + 1; n++) {
      await send(annika, `Email ${String(n)}`)
    }

    const subjects = (await readOutbox(env.FILES)).map((m) => m.subject)
    expect(OUTBOX_SIZE).toBe(20)
    expect(subjects).toHaveLength(20)
    expect(subjects[0]).toBe('Email 21')
    expect(subjects.at(-1)).toBe('Email 2')
  })

  test('The outbox page is closed elsewhere', async () => {
    await send(annika, 'Kept')
    for (const EMAIL_TRANSPORT of ['resend', 'capture']) {
      expect((await testOutboxResponse({ EMAIL_TRANSPORT })).status).toBe(404)
    }
  })

  test('the page is never cached and escapes what it shows', async () => {
    await send(annika, '<b>Hi</b>', '<script>alert(1)</script>')

    const response = await testOutboxResponse(outbox)

    expect(response.headers.get('Cache-Control')).toBe('no-store')
    const html = await response.text()
    expect(html).toContain('&lt;b&gt;Hi&lt;/b&gt;')
    expect(html).not.toContain('<script>')
  })

  test('an empty outbox says so', async () => {
    expect(await (await testOutboxResponse(outbox)).text()).toContain(
      'No emails yet.',
    )
  })
})

describe('The test hooks are open only where no email is sent', () => {
  test('The Plus hook answers on staging', async () => {
    const response = await testPlusResponse(
      postPlus('email=anna@example.com'),
      outbox,
    )

    expect(response.status).toBe(204)
    expect(await hasPlus('anna')).toBe(true)
  })

  test('The test hooks are closed in production', async () => {
    const resend = { EMAIL_TRANSPORT: 'resend' }
    const responses = await Promise.all([
      testInboxResponse(inbox(annika), resend),
      testOutboxResponse(resend),
      testTermsVersionResponse(post('email=anna@example.com'), resend),
      testPlusResponse(postPlus('email=anna@example.com'), resend),
      testRemindersResponse(
        new Request(
          'http://localhost/api/test/reminders?email=anna@example.com&today=2027-01-06',
          { method: 'POST' },
        ),
        () => Promise.resolve({}),
        resend,
      ),
    ])

    expect(responses.map((response) => response.status)).toEqual([
      404, 404, 404, 404, 404,
    ])
    // x-test-client-ip is in context.server.test.ts.
  })

  test('The test hooks are closed in the demo', async () => {
    const off = { EMAIL_TRANSPORT: 'off' }
    const responses = await Promise.all([
      testInboxResponse(inbox(annika), off),
      testOutboxResponse(off),
      testTermsVersionResponse(post('email=anna@example.com'), off),
      testPlusResponse(postPlus('email=anna@example.com'), off),
      testRemindersResponse(
        new Request(
          'http://localhost/api/test/reminders?email=anna@example.com&today=2027-01-06',
          { method: 'POST' },
        ),
        () => Promise.resolve({}),
        off,
      ),
      testPushResponse(
        new Request(`http://localhost/api/test/push?to=${annika}`),
        { PUSH_TRANSPORT: 'off' },
      ),
    ])

    expect(responses.map((response) => response.status)).toEqual([
      404, 404, 404, 404, 404, 404,
    ])
    const headers = new Headers({
      'cf-connecting-ip': '203.0.113.5',
      'x-test-client-ip': '198.51.100.7',
      'x-test-demo': 'a1',
    })
    expect(clientIp(headers, testHooksOpen(off))).toBe('203.0.113.5')
    expect(
      demoTag({ ...off, APP_ENVIRONMENT: 'production' }, headers),
    ).toBeUndefined()
  })
})

describe('Test hook for what is new', () => {
  const capture = { EMAIL_TRANSPORT: 'capture' }
  const post = (query: string) =>
    new Request(`http://localhost:3000/api/test/whats-new?${query}`, {
      method: 'POST',
    })
  const seen = () =>
    env.DB.prepare("SELECT whats_new_seen FROM user WHERE id = 'anna'")
      .first<{ whats_new_seen: string | null }>()
      .then((row) => row?.whats_new_seen)

  beforeEach(async () => {
    await emptyTables('user')
    await addTestUser('anna')
  })

  test('sets and clears what the account has seen', async () => {
    await testWhatsNewResponse(
      post('email=anna@example.com&seen=ledger'),
      capture,
    )
    expect(await seen()).toBe('ledger')

    await testWhatsNewResponse(post('email=anna@example.com'), capture)
    expect(await seen()).toBeNull()
  })

  test('is not there where email is sent', async () => {
    const response = await testWhatsNewResponse(
      post('email=anna@example.com&seen=ledger'),
      { EMAIL_TRANSPORT: 'resend' },
    )

    expect(response.status).toBe(404)
    expect(await seen()).toBeNull()
  })
})
