import { env } from 'cloudflare:workers'
import { sql } from 'drizzle-orm'
import { describe, expect, test } from 'vitest'
import { user } from '#/server/db/schema'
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

describe('A write past the refusal fails', () => {
  test('an insert, an update and a delete', async () => {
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

  test('in a batch', async () => {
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

  test('behind a WITH, and through exec', async () => {
    const d1 = readOnlyD1(env.DB)
    expect(() =>
      d1.prepare('with x as (select 1) insert into user (id) select * from x'),
    ).toThrow('The demo saves nothing')
    expect(() => d1.exec('delete from user')).toThrow('The demo saves nothing')
    await expect(
      d1.batch([env.DB.prepare('delete from user')]),
    ).rejects.toThrow('The demo saves nothing')
  })

  test('a file', async () => {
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
})

describe('Reading works in the demo', () => {
  test('a SELECT, one that begins with WITH, and a batch of them', async () => {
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
