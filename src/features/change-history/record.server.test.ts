import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { createDb } from '#/server/platform/db.server'
import { collectChangeNotifications } from '#/test/change-notifications'
import { grantPlus, removePlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { changeRepository } from './change.repository.server'
import { recordChange, type ChangeRecorderDeps } from './record.server'

const db = createDb(env.DB)
const now = new Date(Date.UTC(2027, 0, 15, 12, 30))

async function addFlat(id: string, ownerId: string) {
  await env.DB.prepare(
    `INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at)
     VALUES (?, 'Kuusikuja 3 B 12', '33100', 'Tampere', 2, 485, 0, 0)`,
  )
    .bind(id)
    .run()
  await env.DB.prepare(
    `INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, ?, 'owner', 0)`,
  )
    .bind(id, ownerId)
    .run()
}

function deps(changes = changeRepository(db)) {
  const { log, lines } = createCaptureLogger()
  const { notify, notified } = collectChangeNotifications()
  const value: ChangeRecorderDeps = {
    userId: 'anna',
    log,
    changes,
    notify,
    now: () => now,
  }
  return { deps: value, lines, notified }
}

beforeEach(async () => {
  await emptyTables(
    'property_changes',
    'property_access',
    'properties',
    'plus_subscriptions',
    'user',
  )
  await addTestUser('anna')
  await grantPlus('anna')
  await addFlat('flat', 'anna')
})

describe("Recording a flat's changes", () => {
  test('logs the change at info without the subject id, and records it', async () => {
    const { deps: value, lines } = deps()

    await recordChange(value, 'transaction.created', {
      propertyId: 'flat',
      transactionId: 'e1',
      subjectId: 'e1',
    })

    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({
      level: 'info',
      event: 'transaction.created',
      propertyId: 'flat',
      transactionId: 'e1',
    })
    expect(lines[0]).not.toHaveProperty('subjectId')
    const [row] = await changeRepository(db).latest('flat', { limit: 5 })
    expect(row).toMatchObject({
      kind: 'transaction.created',
      subjectId: 'e1',
      actorId: 'anna',
      createdAt: now,
    })
  })

  test("A failed record doesn't fail the save", async () => {
    const failing = {
      ...changeRepository(db),
      record: () => Promise.reject(new Error('D1 refused')),
    }
    const { deps: value, lines } = deps(failing)

    await expect(
      recordChange(value, 'property.updated', { propertyId: 'flat' }),
    ).resolves.toBeUndefined()

    expect(lines.map((line) => [line.level, line.event])).toEqual([
      ['info', 'property.updated'],
      ['warn', 'change_history.record_failed'],
    ])
    expect(lines[1]).toMatchObject({
      propertyId: 'flat',
      kind: 'property.updated',
    })
  })

  test('a change with no subject is recorded with none', async () => {
    const { deps: value } = deps()

    await recordChange(value, 'ownership.changed', { propertyId: 'flat' })

    const [row] = await changeRepository(db).latest('flat', { limit: 5 })
    expect(row.subjectId).toBeNull()
  })
})

describe('Who gets a change notification', () => {
  test('a recorded change is told to the others', async () => {
    const { deps: value, notified } = deps()

    await recordChange(value, 'transaction.created', {
      propertyId: 'flat',
      subjectId: 'e1',
    })

    expect(notified).toEqual([
      {
        propertyId: 'flat',
        actorId: 'anna',
        kind: 'transaction.created',
        at: now,
      },
    ])
  })

  test('A failed record sends no notification', async () => {
    const failing = {
      ...changeRepository(db),
      record: () => Promise.reject(new Error('D1 refused')),
    }
    const { deps: value, notified } = deps(failing)

    await recordChange(value, 'transaction.created', { propertyId: 'flat' })

    expect(notified).toEqual([])
  })

  test("A flat Plus doesn't cover sends none", async () => {
    await removePlus('anna')
    const { deps: value, notified } = deps()

    await recordChange(value, 'rent_payment.recorded', { propertyId: 'flat' })

    expect(await changeRepository(db).latest('flat', { limit: 5 })).toEqual([])
    expect(notified).toEqual([])
  })
})
