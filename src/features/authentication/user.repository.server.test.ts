import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { atomicallyAll, createDb } from '#/server/platform/db.server'
import { addTestUser, emptyTables } from '#/test/users.server'
import { userRepository } from './user.repository.server'

const users = userRepository(createDb(env.DB))
const now = new Date(Date.UTC(2026, 10, 20, 12, 0, 0))

const localeOf = async (id: string) =>
  env.DB.prepare('SELECT locale, updated_at FROM user WHERE id = ?')
    .bind(id)
    .first<{ locale: string; updated_at: number }>()

beforeEach(async () => {
  await emptyTables('user')
  await addTestUser('anna')
  await addTestUser('bertta')
})

describe('userRepository.setLocale', () => {
  test("stores the language on that user's account only", async () => {
    await users.setLocale('anna', 'sv', now)

    expect(await localeOf('anna')).toEqual({
      locale: 'sv',
      updated_at: now.getTime(),
    })
    expect((await localeOf('bertta'))?.locale).toBe('fi')
  })
})

describe('userRepository.anonymiseStatements', () => {
  const count = async (table: string, where: string, ...values: string[]) =>
    (
      await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where}`)
        .bind(...values)
        .first<{ n: number }>()
    )?.n

  async function fill() {
    const t = now.getTime()
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at) VALUES ('flat', 'Kuusikuja 3 B 12', '33100', 'Tampere', 2, 485, ?, ?)",
      ).bind(t, t),
      env.DB.prepare(
        "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES ('flat', 'anna', 'owner', ?), ('flat', 'bertta', 'owner', ?)",
      ).bind(t, t),
      env.DB.prepare(
        "INSERT INTO ownership_periods (id, property_id, user_id, share, valid_from) VALUES ('op-anna', 'flat', 'anna', 5000, '2025-03-01'), ('op-bertta', 'flat', 'bertta', 5000, '2025-03-01')",
      ),
      env.DB.prepare(
        "INSERT INTO transactions (id, property_id, type, category, amount, date, created_by, created_at, updated_at) VALUES ('tx', 'flat', 'expense', 'annual_repair', 1000, '2026-11-12', 'anna', ?, ?)",
      ).bind(t, t),
      env.DB.prepare(
        "INSERT INTO property_invitations (id, property_id, email, invited_by, created_at, expires_at) VALUES ('inv-from', 'flat', 'liisa@example.com', 'anna', ?, ?), ('inv-to', 'flat', 'anna@example.com', 'bertta', ?, ?), ('inv-other', 'flat', 'matti@example.com', 'bertta', ?, ?)",
      ).bind(t, t + 1000, t, t + 1000, t, t + 1000),
      env.DB.prepare(
        "INSERT INTO session (id, user_id, token, expires_at, created_at, updated_at) VALUES ('s1', 'anna', 't1', ?, ?, ?), ('s2', 'bertta', 't2', ?, ?, ?)",
      ).bind(t + 1000, t, t, t + 1000, t, t),
      env.DB.prepare(
        "INSERT INTO account (id, account_id, provider_id, user_id, created_at, updated_at) VALUES ('a1', 'anna', 'credential', 'anna', ?, ?)",
      ).bind(t, t),
      env.DB.prepare(
        "INSERT INTO verification (id, identifier, value, expires_at, created_at, updated_at) VALUES ('v1', 'sign-in-otp-anna@example.com', 'x', ?, ?, ?), ('v2', 'email-verification-otp-anna@example.com', 'x', ?, ?, ?), ('v3', 'sign-in-otp-bertta@example.com', 'x', ?, ?, ?)",
      ).bind(t + 1000, t, t, t + 1000, t, t, t + 1000, t, t),
    ])
  }

  test('removes access, invitations, codes, sessions and accounts, and keeps the records', async () => {
    await emptyTables(
      'verification',
      'session',
      'account',
      'transactions',
      'ownership_periods',
      'property_invitations',
      'property_access',
      'properties',
    )
    await fill()

    await atomicallyAll(
      createDb(env.DB),
      users.anonymiseStatements('anna', 'Anna@example.com', now, [
        'sign-in-otp-anna@example.com',
        'email-verification-otp-anna@example.com',
      ]),
    )

    expect(await count('property_access', 'user_id = ?', 'anna')).toBe(0)
    expect(await count('property_access', 'user_id = ?', 'bertta')).toBe(1)
    expect(await count('property_invitations', '1 = 1')).toBe(1)
    expect(await count('session', 'user_id = ?', 'anna')).toBe(0)
    expect(await count('session', 'user_id = ?', 'bertta')).toBe(1)
    expect(await count('account', '1 = 1')).toBe(0)
    expect(await count('verification', '1 = 1')).toBe(1)
    expect(await count('ownership_periods', 'user_id = ?', 'anna')).toBe(1)
    expect(await count('transactions', 'created_by = ?', 'anna')).toBe(1)
    expect(
      await env.DB.prepare(
        'SELECT name, email, image, email_verified, deleted_at FROM user WHERE id = ?',
      )
        .bind('anna')
        .first(),
    ).toEqual({
      name: '',
      email: 'deleted-anna@deleted.invalid',
      image: null,
      email_verified: 0,
      deleted_at: now.getTime(),
    })
    expect(
      await env.DB.prepare('SELECT email FROM user WHERE id = ?')
        .bind('bertta')
        .first(),
    ).toEqual({ email: 'bertta@example.com' })
  })
})
