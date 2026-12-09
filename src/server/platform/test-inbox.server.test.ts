import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { addTestUser, emptyTables } from '#/test/users.server'
import {
  testPlusResponse,
  testRemindersResponse,
  testTermsVersionResponse,
} from './test-inbox.server'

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

  test('is not found unless emails are captured', async () => {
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

  test('is not found unless emails are captured', async () => {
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

  test('is not found unless emails are captured', async () => {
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
