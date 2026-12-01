import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { createDb } from './db.server'
import { createCaptureLogger } from './logger.server'
import { cleanUpExpired } from './scheduled.server'

const db = createDb(env.DB)
const now = new Date('2027-01-15T03:00:00Z')
const t = (iso: string) => new Date(iso).getTime()

const count = async (table: string) =>
  (
    await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first<{
      n: number
    }>()
  )?.n

async function fill(rows: {
  counter: string
  session: string
  code: string
  invitation: string
}) {
  const created = t('2027-01-01T00:00:00Z')
  await env.DB.batch([
    env.DB.prepare(
      'INSERT INTO rate_limit (key, count, window_start) VALUES (?, 1, ?)',
    ).bind('ip:203.0.113.7', t(rows.counter)),
    env.DB.prepare(
      "INSERT INTO session (id, user_id, token, expires_at, created_at, updated_at) VALUES ('s1', 'anna', 'tok', ?, ?, ?)",
    ).bind(t(rows.session), created, created),
    env.DB.prepare(
      "INSERT INTO verification (id, identifier, value, expires_at, created_at, updated_at) VALUES ('v1', 'sign-in-otp-anna@example.com', '123456:0', ?, ?, ?)",
    ).bind(t(rows.code), created, created),
    env.DB.prepare(
      "INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at) VALUES ('flat', 'Kuusikuja 3 B 12', '33100', 'Tampere', 2, 485, ?, ?)",
    ).bind(created, created),
    env.DB.prepare(
      "INSERT INTO property_invitations (id, property_id, email, invited_by, created_at, expires_at) VALUES ('inv', 'flat', 'liisa@example.com', 'anna', ?, ?)",
    ).bind(created, t(rows.invitation)),
  ])
}

beforeEach(async () => {
  for (const table of [
    'rate_limit',
    'session',
    'verification',
    'property_invitations',
    'properties',
    'user',
  ]) {
    await env.DB.exec(`DELETE FROM ${table}`)
  }
  const created = t('2027-01-01T00:00:00Z')
  await env.DB.prepare(
    "INSERT INTO user (id, name, email, email_verified, locale, created_at, updated_at) VALUES ('anna', '', 'anna@example.com', 1, 'fi', ?, ?)",
  )
    .bind(created, created)
    .run()
})

describe('Sign-in data is kept only as long as it is needed', () => {
  test('Expired data is deleted', async () => {
    await fill({
      counter: '2027-01-14T02:00:00Z',
      session: '2027-01-10T00:00:00Z',
      code: '2027-01-15T02:50:00Z',
      invitation: '2027-01-01T00:00:00Z',
    })
    const { log, lines } = createCaptureLogger()

    await cleanUpExpired(db, log, now)

    for (const table of [
      'rate_limit',
      'session',
      'verification',
      'property_invitations',
    ]) {
      expect(await count(table)).toBe(0)
    }
    expect(lines).toEqual([
      expect.objectContaining({
        level: 'info',
        event: 'privacy.expired_data_deleted',
        limits: 1,
        sessions: 1,
        codes: 1,
        invitations: 1,
      }),
    ])
  })

  test('Valid data is kept', async () => {
    await fill({
      counter: '2027-01-14T04:00:00Z',
      session: '2027-02-10T00:00:00Z',
      code: '2027-01-15T03:05:00Z',
      invitation: '2027-01-20T00:00:00Z',
    })
    const { log, lines } = createCaptureLogger()

    await cleanUpExpired(db, log, now)

    for (const table of [
      'rate_limit',
      'session',
      'verification',
      'property_invitations',
    ]) {
      expect(await count(table)).toBe(1)
    }
    expect(lines).toEqual([
      expect.objectContaining({
        event: 'privacy.expired_data_deleted',
        limits: 0,
        sessions: 0,
        codes: 0,
        invitations: 0,
      }),
    ])
  })

  test('A failure is logged as an error and not thrown', async () => {
    const { log, lines } = createCaptureLogger()
    const broken = {
      delete: () => {
        throw new Error('database is down')
      },
      batch: () => Promise.reject(new Error('database is down')),
    } as unknown as typeof db

    await expect(cleanUpExpired(broken, log, now)).resolves.toBeUndefined()

    expect(lines).toEqual([
      expect.objectContaining({
        level: 'error',
        event: 'privacy.cleanup_failed',
      }),
    ])
  })
})
