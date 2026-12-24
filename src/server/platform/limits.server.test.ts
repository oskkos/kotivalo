import { EMAIL_CHANGE_LIMITS } from '#/features/account/email-change.server'
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { rateLimit } from '#/server/db/schema'
import { createDb } from './db.server'
import { DELETION_CODE_LIMIT } from '#/features/account/deletion.server'
import { CODE_REQUEST_LIMITS } from '#/features/authentication/sign-in.server'
import { INVITATION_LIMITS } from '#/features/sharing/sharing.server'
import { CLIENT_LOG_LIMITS } from './client-log.server'
import { LONGEST_LIMIT_WINDOW_SECONDS } from '#/server/db/cleanup'
import { consumeLimit } from './limits.server'

const db = createDb(env.DB)
const rule = { windowSeconds: 60, max: 3 }
const at = (seconds: number) =>
  new Date(Date.UTC(2026, 10, 18, 10, 0, 0) + seconds * 1000)

beforeEach(async () => {
  await db.delete(rateLimit)
})

describe('consumeLimit', () => {
  test('allows requests up to the limit within the window', async () => {
    const results = []
    for (const second of [0, 10, 20]) {
      results.push(await consumeLimit(db, 'ip:1', rule, at(second)))
    }
    expect(results.map((r) => r.allowed)).toEqual([true, true, true])
  })

  test('refuses the request over the limit and says when to retry', async () => {
    for (const second of [0, 10, 20]) {
      await consumeLimit(db, 'ip:1', rule, at(second))
    }
    expect(await consumeLimit(db, 'ip:1', rule, at(45))).toEqual({
      allowed: false,
      count: 4,
      retryAfterSeconds: 15,
    })
  })

  test('starts a new window once the previous one has passed', async () => {
    for (const second of [0, 10, 20, 30]) {
      await consumeLimit(db, 'ip:1', rule, at(second))
    }
    expect((await consumeLimit(db, 'ip:1', rule, at(60))).allowed).toBe(true)
    const [row] = await db.select().from(rateLimit)
    expect(row).toEqual({ key: 'ip:1', count: 1, windowStart: at(60) })
  })

  test('counts each key separately', async () => {
    for (const second of [0, 1, 2, 3]) {
      await consumeLimit(db, 'ip:1', rule, at(second))
    }
    expect((await consumeLimit(db, 'ip:2', rule, at(4))).allowed).toBe(true)
  })

  test('lets only the allowed number through concurrent requests', async () => {
    const results = await Promise.all(
      Array.from({ length: 6 }, () => consumeLimit(db, 'ip:1', rule, at(0))),
    )
    expect(results.filter((r) => r.allowed)).toHaveLength(3)
  })
})

describe('consumeLimit with an amount', () => {
  test('adds the amount in one count, and refuses a count that crosses the limit', async () => {
    const first = await consumeLimit(db, 'pages:1', rule, at(0), 2)
    expect(first).toEqual({ allowed: true, count: 2, retryAfterSeconds: 0 })

    const crossing = await consumeLimit(db, 'pages:1', rule, at(10), 2)
    expect(crossing).toEqual({
      allowed: false,
      count: 4,
      retryAfterSeconds: 50,
    })
  })

  test('starts a new window at the amount', async () => {
    await consumeLimit(db, 'pages:1', rule, at(0), 3)
    const next = await consumeLimit(db, 'pages:1', rule, at(60), 2)
    expect(next.count).toBe(2)
    const [row] = await db.select().from(rateLimit)
    expect(row).toEqual({ key: 'pages:1', count: 2, windowStart: at(60) })
  })
})

describe('LONGEST_LIMIT_WINDOW_SECONDS', () => {
  test('is at least as long as every limit rule in the app', () => {
    const windows = [
      ...Object.values(CODE_REQUEST_LIMITS),
      CLIENT_LOG_LIMITS.perIp,
      DELETION_CODE_LIMIT,
      ...Object.values(EMAIL_CHANGE_LIMITS),
      INVITATION_LIMITS.perUserPerDay,
    ].map((rule) => rule.windowSeconds)

    expect(windows.length).toBeGreaterThan(0)
    for (const seconds of windows) {
      expect(seconds).toBeLessThanOrEqual(LONGEST_LIMIT_WINDOW_SECONDS)
    }
  })
})
