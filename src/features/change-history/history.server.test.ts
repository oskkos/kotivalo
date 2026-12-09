import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { createDb } from '#/server/platform/db.server'
import { grantPlus, removePlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { changeRepository } from './change.repository.server'
import {
  getChangeHistory,
  HISTORY_PAGE_SIZE,
  type ChangeHistoryDeps,
} from './history.server'

const db = createDb(env.DB)
const now = new Date(Date.UTC(2027, 0, 20, 10, 0))

const deps = (userId: string): ChangeHistoryDeps => ({
  userId,
  sharing: sharingRepository(db),
  changes: changeRepository(db),
  now: () => now,
})

async function addChanges(count: number, days = 0) {
  const statements = Array.from({ length: count }, (_, i) =>
    env.DB.prepare(
      `INSERT INTO property_changes (id, property_id, actor_id, kind, subject_id, created_at)
       VALUES (?, 'flat', 'annika', 'transaction.created', NULL, ?)`,
    ).bind(
      `c-${String(days)}-${String(i).padStart(3, '0')}`,
      now.getTime() - days * 86_400_000 - (count - i) * 60_000,
    ),
  )
  await env.DB.batch(statements)
}

beforeEach(async () => {
  await emptyTables(
    'property_changes',
    'property_access',
    'properties',
    'plus_subscriptions',
    'user',
  )
  for (const id of ['annika', 'liisa', 'pekka']) {
    await addTestUser(id)
  }
  await grantPlus('annika')
  await env.DB.prepare(
    `INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at)
     VALUES ('flat', 'Kuusikuja 3 B 12', '33100', 'Tampere', 2, 485, 0, 0)`,
  ).run()
  await env.DB.prepare(
    `INSERT INTO property_access (property_id, user_id, role, created_at)
     VALUES ('flat', 'annika', 'owner', 0), ('flat', 'liisa', 'member', 0)`,
  ).run()
})

describe('The change history page', () => {
  test('The whole history', async () => {
    await addChanges(60)

    const first = await getChangeHistory(deps('liisa'), 'flat')
    if (!first.ok) {
      throw new Error(first.reason)
    }
    expect(first.changes).toHaveLength(HISTORY_PAGE_SIZE)
    expect(first.next).not.toBeNull()
    const times = first.changes.map((c) => c.createdAt.getTime())
    expect(times).toEqual([...times].sort((a, b) => b - a))

    const second = await getChangeHistory(
      deps('liisa'),
      'flat',
      first.next ?? undefined,
    )
    if (!second.ok) {
      throw new Error(second.reason)
    }
    expect(second.changes).toHaveLength(10)
    expect(second.next).toBeNull()
    expect(
      new Set([...first.changes, ...second.changes].map((c) => c.id)).size,
    ).toBe(60)
  })

  test('exactly a page has no next page', async () => {
    await addChanges(HISTORY_PAGE_SIZE)

    const page = await getChangeHistory(deps('annika'), 'flat')

    expect(page.ok && page.next).toBeNull()
  })

  test('only the last 90 days are listed', async () => {
    await addChanges(2, 91)
    await addChanges(3, 5)

    const page = await getChangeHistory(deps('annika'), 'flat')

    expect(page.ok && page.changes).toHaveLength(3)
  })

  test('A user without access', async () => {
    await addChanges(1)

    expect(await getChangeHistory(deps('pekka'), 'flat')).toEqual({
      ok: false,
      reason: 'property_not_found',
    })
  })

  test("a flat Plus doesn't cover is not found, also for its owner", async () => {
    await addChanges(1)
    await removePlus('annika')

    for (const userId of ['annika', 'liisa']) {
      expect(await getChangeHistory(deps(userId), 'flat')).toEqual({
        ok: false,
        reason: 'property_not_found',
      })
    }
  })
})
