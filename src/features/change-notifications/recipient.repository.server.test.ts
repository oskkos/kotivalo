import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { createDb } from '#/server/platform/db.server'
import {
  CHANGE_NOTIFICATION_TABLES,
  devices,
  person,
  recordedAt,
  sharedFlat,
} from '#/test/change-notifications.server'
import { emptyTables } from '#/test/users.server'
import { CHANGE_GROUP_READ } from './limits'
import { recipientRepository } from './recipient.repository.server'

const repo = recipientRepository(createDb(env.DB))
const flat = 'koivupolku'

const recipientsOf = async (actorId = 'jussi') =>
  (await repo.recipients(flat, actorId)).map((d) => `${d.userId}:${d.id}`)

beforeEach(async () => {
  await emptyTables(...CHANGE_NOTIFICATION_TABLES)
  await person('jussi')
  await person('annika')
})

describe('recipientRepository.recipients', () => {
  test('leaves the actor out', async () => {
    await sharedFlat(flat, 'Koivupolku 7 A 4', [
      { userId: 'annika' },
      { userId: 'jussi' },
    ])
    await devices('annika')
    await devices('jussi')
    expect(await recipientsOf()).toEqual(['annika:annika-1'])
  })

  test('includes a member with a 0 % share', async () => {
    await person('liisa')
    await sharedFlat(flat, 'Koivupolku 7 A 4', [
      { userId: 'jussi' },
      { userId: 'liisa', role: 'member' },
    ])
    await devices('liisa')
    expect(await recipientsOf()).toEqual(['liisa:liisa-1'])
  })

  test('leaves out a user with the switch off', async () => {
    await person('liisa', { changeNotifications: false })
    await sharedFlat(flat, 'Koivupolku 7 A 4', [
      { userId: 'jussi' },
      { userId: 'liisa' },
    ])
    await devices('liisa')
    expect(await recipientsOf()).toEqual([])
  })

  test('leaves out a user without a device', async () => {
    await sharedFlat(flat, 'Koivupolku 7 A 4', [
      { userId: 'jussi' },
      { userId: 'annika' },
    ])
    expect(await recipientsOf()).toEqual([])
  })

  test('leaves out a user who archived the flat', async () => {
    await person('liisa')
    await sharedFlat(flat, 'Koivupolku 7 A 4', [
      { userId: 'jussi' },
      { userId: 'annika', archived: true },
      { userId: 'liisa' },
    ])
    await devices('annika')
    await devices('liisa')
    expect(await recipientsOf()).toEqual(['liisa:liisa-1'])
  })

  test('leaves out a deleted account', async () => {
    await sharedFlat(flat, 'Koivupolku 7 A 4', [
      { userId: 'jussi' },
      { userId: 'annika' },
    ])
    await devices('annika')
    await env.DB.prepare(
      "UPDATE user SET deleted_at = 1 WHERE id = 'annika'",
    ).run()
    expect(await recipientsOf()).toEqual([])
  })

  test('leaves out a former owner, who has no access', async () => {
    await person('pekka')
    await sharedFlat(flat, 'Koivupolku 7 A 4', [{ userId: 'jussi' }])
    await env.DB.prepare(
      "INSERT INTO ownership_periods (id, property_id, user_id, share, valid_from, valid_to) VALUES ('op-pekka', ?, 'pekka', 10000, '2020-01-01', '2026-12-31')",
    )
      .bind(flat)
      .run()
    await devices('pekka')
    expect(await recipientsOf()).toEqual([])
  })

  test('orders the users by access time and keeps their devices together', async () => {
    await person('liisa')
    await sharedFlat(flat, 'Koivupolku 7 A 4', [
      { userId: 'liisa' },
      { userId: 'jussi' },
      { userId: 'annika' },
    ])
    await devices('annika', 2)
    await devices('liisa', 2)
    expect(await recipientsOf()).toEqual([
      'liisa:liisa-1',
      'liisa:liisa-2',
      'annika:annika-1',
      'annika:annika-2',
    ])
  })
})

describe('recipientRepository.context', () => {
  const at = (time: string) => new Date(`2027-01-06T${time}Z`)

  test("gives the actor's name, the address and their changes since, newest first", async () => {
    await sharedFlat(flat, 'Koivupolku 7 A 4', [
      { userId: 'jussi' },
      { userId: 'annika' },
    ])
    await recordedAt(flat, 'jussi', at('09:00:00'))
    await recordedAt(flat, 'jussi', at('10:00:00'))
    await recordedAt(flat, 'jussi', at('10:05:00'))
    await recordedAt(flat, 'annika', at('10:06:00'))
    expect(await repo.context(flat, 'jussi', at('09:30:00'))).toEqual({
      actorName: 'Jussi',
      streetAddress: 'Koivupolku 7 A 4',
      times: [at('10:05:00'), at('10:00:00')],
    })
  })

  test('gives no times when the actor has none', async () => {
    await sharedFlat(flat, 'Koivupolku 7 A 4', [{ userId: 'jussi' }])
    expect(await repo.context(flat, 'jussi', at('00:00:00'))).toEqual({
      actorName: 'Jussi',
      streetAddress: 'Koivupolku 7 A 4',
      times: [],
    })
  })

  test(`reads at most ${String(CHANGE_GROUP_READ)} changes`, async () => {
    await sharedFlat(flat, 'Koivupolku 7 A 4', [{ userId: 'jussi' }])
    const statements = Array.from({ length: CHANGE_GROUP_READ + 5 }, (_, n) =>
      env.DB.prepare(
        "INSERT INTO property_changes (id, property_id, actor_id, kind, subject_id, created_at) VALUES (?, ?, 'jussi', 'transaction.created', NULL, ?)",
      ).bind(`c-${String(n)}`, flat, at('10:00:00').getTime() + n * 1000),
    )
    await env.DB.batch(statements)
    const context = await repo.context(flat, 'jussi', at('00:00:00'))
    expect(context?.times).toHaveLength(CHANGE_GROUP_READ)
  })

  test('gives nothing for a flat that is gone', async () => {
    expect(await repo.context('gone', 'jussi', at('00:00:00'))).toBeUndefined()
  })
})
