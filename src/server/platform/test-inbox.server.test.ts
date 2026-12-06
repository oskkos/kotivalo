import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { addTestUser, emptyTables } from '#/test/users.server'
import { testPlusResponse, testTermsVersionResponse } from './test-inbox.server'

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
