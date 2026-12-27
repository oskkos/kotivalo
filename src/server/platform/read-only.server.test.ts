import { env, withEnv } from 'cloudflare:workers'
import { sql } from 'drizzle-orm'
import { describe, expect, test } from 'vitest'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { user } from '#/server/db/schema'
import { setTestRequest } from '#/test/tanstack-start-server'
import { getRequestContext, type RequestContext } from './context.server'
import { createDb } from './db.server'
import { isRead, readOnlyBucket, readOnlyD1 } from './read-only.server'
import { createR2Storage } from './storage.server'

const db = createDb(readOnlyD1(env.DB))
const writable = createDb(env.DB)

const person = (id: string) => ({
  id,
  name: 'Testi',
  email: `${id}@example.com`,
  locale: 'fi' as const,
  createdAt: new Date(),
  updatedAt: new Date(),
})

const ids = async () =>
  (await writable.select({ id: user.id }).from(user)).map((row) => row.id)

/** Drizzle wraps what D1 throws; the reason is the cause. */
async function refusal(run: () => unknown): Promise<string> {
  try {
    await run()
  } catch (error) {
    const { cause } = error as Error
    return (cause instanceof Error ? cause : (error as Error)).name
  }
  return 'it ran'
}

/** Production's settings that decide whether a request is in the demo. */
const production = {
  ...env,
  APP_ENVIRONMENT: 'production',
  EMAIL_TRANSPORT: 'resend',
  RESEND_API_KEY: 'not-a-key',
}

const request = (headers: Record<string, string>) =>
  new Request('http://localhost/', { headers })

/** Adds a flat for a user of its own, through the context's database. */
async function addFlat(context: RequestContext, userId: string) {
  await writable.insert(user).values(person(userId)).onConflictDoNothing()
  await propertyRepository(context.db).create(
    userId,
    {
      streetAddress: 'Koivukatu 8 A 14',
      postcode: '33100',
      city: 'Tampere',
      roomCount: 2,
      floorArea: 520,
    },
    new Date(),
    '2026-01-01',
  )
}

const flatsOf = async (userId: string) =>
  (await propertyRepository(writable).listForUser(userId)).length

describe('The demo saves nothing', () => {
  test('A write past the refusal fails', async () => {
    await writable.insert(user).values(person('ro-kept'))
    const before = await ids()

    for (const write of [
      () => db.insert(user).values(person('ro-new')),
      () => db.update(user).set({ name: 'Muu' }),
      () => db.delete(user),
    ]) {
      expect(await refusal(write)).toBe('ReadOnlyError')
    }
    expect(await ids()).toEqual(before)
  })

  test('a write in a batch fails', async () => {
    const before = await ids()
    expect(
      await refusal(() =>
        db.batch([
          db.select().from(user),
          db.insert(user).values(person('ro-batch')),
        ]),
      ),
    ).toBe('ReadOnlyError')
    expect(await ids()).toEqual(before)
  })

  test('a write behind a WITH, and through exec, fails', async () => {
    const d1 = readOnlyD1(env.DB)
    expect(() =>
      d1.prepare('with x as (select 1) insert into user (id) select * from x'),
    ).toThrow('The demo saves nothing')
    expect(() => d1.exec('delete from user')).toThrow('The demo saves nothing')
    await expect(
      d1.batch([env.DB.prepare('delete from user')]),
    ).rejects.toThrow('The demo saves nothing')
  })

  test('storing or removing a file fails', async () => {
    await env.FILES.put('receipts/ro-kept', 'x')
    const storage = createR2Storage(readOnlyBucket(env.FILES))

    await expect(
      storage.put('receipts/ro-new', new Uint8Array([1]), 'image/png'),
    ).rejects.toThrow('The demo saves nothing')
    await expect(storage.delete('receipts/ro-kept')).rejects.toThrow(
      'The demo saves nothing',
    )
    await expect(storage.deleteMany(['receipts/ro-kept'])).rejects.toThrow(
      'The demo saves nothing',
    )
    expect(await env.FILES.head('receipts/ro-new')).toBeNull()
    expect(await env.FILES.head('receipts/ro-kept')).not.toBeNull()
    expect(await storage.get('receipts/ro-kept')).not.toBeNull()
  })

  test('Reading works in the demo', async () => {
    await writable.insert(user).values(person('ro-read')).onConflictDoNothing()

    expect(await db.select({ id: user.id }).from(user)).toContainEqual({
      id: 'ro-read',
    })
    const rows = await db.all(
      sql`with x as (select id from user) select * from x`,
    )
    expect(rows).toContainEqual({ id: 'ro-read' })
    const [first] = await db.batch([db.select().from(user)])
    expect(first.length).toBeGreaterThan(0)
  })

  test('Production saves as before', async () => {
    setTestRequest(request({ 'x-test-demo': 'a1' }))
    await withEnv(production, async () => {
      const context = getRequestContext()
      await addFlat(context, 'ro-production')
      await context.storage.put(
        'receipts/ro-production',
        new Uint8Array([1]),
        'image/png',
      )
    })

    expect(await flatsOf('ro-production')).toBe(1)
    expect(await env.FILES.head('receipts/ro-production')).not.toBeNull()
  })

  test.each([
    ['in the demo’s deployment', { ...env, APP_ENVIRONMENT: 'demo' }, {}],
    ['in a test’s demo', { ...env }, { 'x-test-demo': 'a1' }],
  ])('the request context only reads %s', async (_, demoEnv, headers) => {
    setTestRequest(request(headers))
    await withEnv(demoEnv, async () => {
      const context = getRequestContext()
      expect(await refusal(() => addFlat(context, 'ro-demo'))).toBe(
        'ReadOnlyError',
      )
      await expect(
        context.storage.put(
          'receipts/ro-demo',
          new Uint8Array([1]),
          'image/png',
        ),
      ).rejects.toThrow('The demo saves nothing')
    })

    expect(await flatsOf('ro-demo')).toBe(0)
    expect(await env.FILES.head('receipts/ro-demo')).toBeNull()
  })
})

describe('isRead', () => {
  test.each([
    ['select "update" from "delete"', true],
    ["select * from t where a = 'x; delete from t'", true],
    ['  -- delete\nSELECT 1;', true],
    ['with a as (select 1) select * from a', true],
    ['with a as (select 1) delete from t', false],
    ['select 1; delete from t', false],
    ['pragma foreign_keys = off', false],
    ['replace into t values (1)', false],
    ['(delete from t)', false],
  ])('%s: %s', (statement, read) => {
    expect(isRead(statement)).toBe(read)
  })
})
