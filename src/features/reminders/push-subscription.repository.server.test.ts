import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { atomicallyAll, createDb } from '#/server/platform/db.server'
import { addTestUser, emptyTables } from '#/test/users.server'
import { MAX_PUSH_DEVICES } from './limits'
import { pushSubscriptionRepository } from './push-subscription.repository.server'

const db = createDb(env.DB)
const subscriptions = pushSubscriptionRepository(db)

const device = (n: number) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/device-${String(n)}`,
  p256dh: `key-${String(n)}`,
  auth: `auth-${String(n)}`,
})
const at = (n: number) => new Date(Date.UTC(2027, 0, 1, 0, 0, n))

async function save(userId: string, n: number, second = n) {
  await atomicallyAll(
    db,
    subscriptions.saveStatements(userId, device(n), at(second)),
  )
}

beforeEach(async () => {
  await emptyTables('push_subscriptions', 'user')
  for (const id of ['annika', 'jussi']) {
    await addTestUser(id)
  }
})

describe('the push subscription repository', () => {
  test('a saved subscription is stored for the user', async () => {
    await save('annika', 1)

    const rows = await subscriptions.forUsers(['annika'])

    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ userId: 'annika', ...device(1) })
    expect(await subscriptions.ownerOf(device(1).endpoint)).toBe('annika')
  })

  test('saving an endpoint that another account has, with its keys, moves it', async () => {
    await save('annika', 1)
    await atomicallyAll(
      db,
      subscriptions.saveStatements('jussi', device(1), at(10)),
    )

    expect(await subscriptions.forUsers(['annika'])).toEqual([])
    expect(await subscriptions.ownerOf(device(1).endpoint)).toBe('jussi')
  })

  test('saving the same endpoint again keeps one row with the new keys', async () => {
    await save('annika', 1)
    await atomicallyAll(
      db,
      subscriptions.saveStatements(
        'annika',
        { ...device(1), p256dh: 'new-key' },
        at(20),
      ),
    )

    const rows = await subscriptions.forUsers(['annika'])

    expect(rows).toHaveLength(1)
    expect(rows[0].p256dh).toBe('new-key')
  })

  test('a sixth device replaces the oldest', async () => {
    for (let n = 1; n <= MAX_PUSH_DEVICES; n += 1) {
      await save('annika', n)
    }
    await save('annika', 6)

    const endpoints = (await subscriptions.forUsers(['annika'])).map(
      (row) => row.endpoint,
    )

    expect(endpoints).toHaveLength(MAX_PUSH_DEVICES)
    expect(endpoints).not.toContain(device(1).endpoint)
    expect(endpoints).toContain(device(6).endpoint)
  })

  test('another user’s devices are not counted against the limit', async () => {
    for (let n = 1; n <= MAX_PUSH_DEVICES; n += 1) {
      await save('jussi', n, n)
    }
    await save('annika', 10, 10)

    expect(await subscriptions.forUsers(['jussi'])).toHaveLength(
      MAX_PUSH_DEVICES,
    )
  })

  test('remove deletes only the user’s own subscription', async () => {
    await save('annika', 1)

    expect(await subscriptions.remove('jussi', device(1).endpoint)).toBe(false)
    expect(await subscriptions.remove('annika', device(1).endpoint)).toBe(true)
    expect(await subscriptions.ownerOf(device(1).endpoint)).toBeUndefined()
  })

  test('removeOfOthers keeps the user’s own and deletes another’s with the same keys', async () => {
    await save('annika', 1)

    expect(await subscriptions.removeOfOthers('annika', device(1))).toBe(false)
    expect(
      await subscriptions.removeOfOthers('jussi', {
        ...device(1),
        auth: 'guessed',
      }),
    ).toBe(false)
    expect(await subscriptions.ownerOf(device(1).endpoint)).toBe('annika')
    expect(await subscriptions.removeOfOthers('jussi', device(1))).toBe(true)
    expect(await subscriptions.ownerOf(device(1).endpoint)).toBeUndefined()
  })

  test('another account can’t take an endpoint without its keys', async () => {
    await save('annika', 1)

    await atomicallyAll(
      db,
      subscriptions.saveStatements(
        'jussi',
        { ...device(1), p256dh: 'other', auth: 'other' },
        at(10),
      ),
    )

    expect(await subscriptions.ownerOf(device(1).endpoint)).toBe('annika')
    expect((await subscriptions.forUsers(['annika']))[0].p256dh).toBe('key-1')
  })

  test('deleteGone deletes the given ids only', async () => {
    await save('annika', 1)
    await save('annika', 2)
    const [first] = await subscriptions.forUsers(['annika'])

    await subscriptions.deleteGone([first.id])
    await subscriptions.deleteGone([])

    expect(await subscriptions.forUsers(['annika'])).toHaveLength(1)
  })

  test('the export lists the push service’s host and the date', async () => {
    await save('annika', 1)

    expect(await subscriptions.listForExport('annika')).toEqual([
      { host: 'fcm.googleapis.com', createdAt: at(1) },
    ])
    expect(await subscriptions.listForExport('jussi')).toEqual([])
  })

  test('the subscriptions go with the user row', async () => {
    await save('annika', 1)
    await env.DB.prepare("DELETE FROM user WHERE id = 'annika'").run()

    expect(await subscriptions.forUsers(['annika'])).toEqual([])
  })
})
