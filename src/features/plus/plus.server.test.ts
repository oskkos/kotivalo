import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { createDb } from '#/server/platform/db.server'
import {
  createCaptureLogger,
  type LogLine,
} from '#/server/platform/logger.server'
import { grantPlus, removePlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { planRepository } from './plan.repository.server'
import { chooseActiveFlat, getPlanStatus, type PlusDeps } from './plus.server'

const db = createDb(env.DB)
const now = new Date(Date.UTC(2026, 11, 6, 10, 0, 0))
let lines: LogLine[] = []

function deps(userId = 'annika'): PlusDeps {
  const capture = createCaptureLogger()
  lines = capture.lines
  return { userId, plans: planRepository(db), log: capture.log, now: () => now }
}

async function addFlat(userId: string, streetAddress: string) {
  return (
    await propertyRepository(db).create(
      userId,
      {
        streetAddress,
        postcode: '33100',
        city: 'Tampere',
        roomCount: 2,
        floorArea: 485,
      },
      now,
      '2025-03-01',
    )
  ).id
}

const standing = async (userId = 'annika') =>
  planRepository(db).standing(userId)

let koivupolku = ''
let kuusikuja = ''
let rantatie = ''

beforeEach(async () => {
  await emptyTables(
    'plus_subscriptions',
    'property_documents',
    'receipts',
    'transactions',
    'ownership_periods',
    'property_access',
    'properties',
    'user',
  )
  await addTestUser('annika')
  await addTestUser('jussi')
  // Three flats added with Plus; when it ends, Annika has to choose.
  await grantPlus('annika')
  koivupolku = await addFlat('annika', 'Koivupolku 7 A 4')
  kuusikuja = await addFlat('annika', 'Kuusikuja 3 B 12')
  rantatie = await addFlat('annika', 'Rantatie 12 C 30')
  await removePlus('annika')
})

describe('Choosing the active flat', () => {
  test('Choosing the flat that stays active', async () => {
    expect((await standing()).mustChoose).toBe(true)

    expect(await chooseActiveFlat(deps(), kuusikuja)).toEqual({ ok: true })

    const after = await standing()
    expect(after.mustChoose).toBe(false)
    expect(Object.fromEntries(after.flats)).toEqual({
      [koivupolku]: 'readOnly',
      [kuusikuja]: 'active',
      [rantatie]: 'readOnly',
    })
    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'info',
        event: 'plus.active_flat_chosen',
        propertyId: kuusikuja,
      }),
    )
  })

  test('choosing clears the other flats and keeps the chosen one', async () => {
    await chooseActiveFlat(deps(), kuusikuja)

    const { results } = await env.DB.prepare(
      "SELECT property_id, kept_active_at FROM property_access WHERE user_id = 'annika'",
    ).all<{ property_id: string; kept_active_at: number | null }>()
    expect(
      Object.fromEntries(results.map((r) => [r.property_id, r.kept_active_at])),
    ).toEqual({
      [koivupolku]: null,
      [kuusikuja]: now.getTime(),
      [rantatie]: null,
    })
  })

  test("The choice can't be changed", async () => {
    await chooseActiveFlat(deps(), kuusikuja)

    expect(await chooseActiveFlat(deps(), koivupolku)).toEqual({
      ok: false,
      reason: 'active_flat_choice_closed',
    })

    expect((await standing()).flats.get(kuusikuja)).toBe('active')
    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'warn',
        event: 'plus.choice_refused',
        propertyId: koivupolku,
      }),
    )
  })

  test('Archiving the active flat opens the choice again', async () => {
    await chooseActiveFlat(deps(), kuusikuja)

    await propertyRepository(db).setArchived('annika', kuusikuja, now)

    const after = await standing()
    expect(after.mustChoose).toBe(true)
    expect(after.counted).toBe(2)
    expect(await chooseActiveFlat(deps(), rantatie)).toEqual({ ok: true })
  })

  test("choosing a flat that doesn't count is refused", async () => {
    await propertyRepository(db).setArchived('annika', rantatie, now)
    const hallilantie = await addFlat('jussi', 'Hallilantie 12 B 8')
    await env.DB.prepare(
      "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'annika', 'member', 0)",
    )
      .bind(hallilantie)
      .run()

    for (const flat of [rantatie, hallilantie, 'missing']) {
      expect(await chooseActiveFlat(deps(), flat)).toEqual({
        ok: false,
        reason: 'active_flat_choice_closed',
      })
    }
    expect((await standing()).mustChoose).toBe(true)
  })

  test('a user with Plus has nothing to choose', async () => {
    await grantPlus('annika')

    expect(await chooseActiveFlat(deps(), kuusikuja)).toEqual({
      ok: false,
      reason: 'active_flat_choice_closed',
    })
  })
})

describe('The plan status for the account card', () => {
  test('a free user over the limit, with their storage use', async () => {
    await env.DB.prepare(
      "INSERT INTO property_documents (id, property_id, kind, name, date, key, content_type, size, filename, uploaded_by, created_at, updated_at) VALUES ('d', ?, 'other', 'D', '2026-01-01', 'attachments/d', 'application/pdf', 12582912, 'd.pdf', 'annika', 0, 0)",
    )
      .bind(koivupolku)
      .run()

    expect(await getPlanStatus(deps())).toEqual({
      hasPlus: false,
      counted: 3,
      limit: 1,
      usedBytes: 12_582_912,
      limitBytes: 104_857_600,
    })
  })

  test('a Plus user has 5 GB', async () => {
    await grantPlus('annika')

    expect(await getPlanStatus(deps())).toMatchObject({
      hasPlus: true,
      usedBytes: 0,
      limitBytes: 5_368_709_120,
    })
  })
})
