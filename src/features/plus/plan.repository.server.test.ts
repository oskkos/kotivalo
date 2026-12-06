import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { createDb } from '#/server/platform/db.server'
import { grantPlus, removePlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { planRepository } from './plan.repository.server'
import { canRecordIn } from './standing'
import { standingCases, type StandingCase } from './standing.cases'

const db = createDb(env.DB)
const plans = planRepository(db)
const now = new Date(Date.UTC(2026, 10, 19, 12, 0, 0))

beforeEach(async () => {
  await emptyTables(
    'plus_subscriptions',
    'ownership_periods',
    'property_access',
    'properties',
    'user',
  )
  for (const id of ['annika', 'jussi', 'holder']) {
    await addTestUser(id)
  }
})

/** Flats straight into the database, the way the cases describe them. */
async function setUp(c: StandingCase) {
  if (c.hasPlus) {
    await grantPlus('annika')
  }
  for (const flat of c.flats) {
    await env.DB.prepare(
      "INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at) VALUES (?, 'Kuusikuja 3 B 12', '33100', 'Tampere', 2, 485, 0, 0)",
    )
      .bind(flat.id)
      .run()
    await env.DB.prepare(
      'INSERT INTO property_access (property_id, user_id, role, created_at, archived_at, kept_active_at) VALUES (?, ?, ?, 0, ?, ?)',
    )
      .bind(
        flat.id,
        'annika',
        flat.role,
        flat.archived ? 1 : null,
        flat.kept ? 1 : null,
      )
      .run()
    if (flat.covered) {
      await grantPlus('holder')
      await env.DB.prepare(
        "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'holder', 'owner', 0)",
      )
        .bind(flat.id)
        .run()
    }
  }
}

/** What the SQL rule and the standing read answer, in the case's shape. */
async function answer(c: StandingCase) {
  await setUp(c)
  const standing = await plans.standing('annika')
  const recordable: Record<string, boolean> = {}
  for (const flat of c.flats) {
    recordable[flat.id] = await plans.canRecord('annika', flat.id)
  }
  return {
    standing: {
      standings: Object.fromEntries(standing.flats),
      mustChoose: standing.mustChoose,
      counted: standing.counted,
    },
    recordable,
  }
}

const recordableIn = (c: StandingCase) =>
  Object.fromEntries(
    Object.entries(c.expected.standings).map(([id, standing]) => [
      id,
      canRecordIn(standing),
    ]),
  )

const titled = (cases: StandingCase[]) =>
  cases.map((c) => ({ title: c.scenario?.name ?? c.name, c }))

describe('The plan rule in SQL and in TypeScript', () => {
  test.each(titled(standingCases.filter((c) => c.scenario === undefined)))(
    'agree on $title',
    async ({ c }) => {
      const result = await answer(c)

      expect(result.standing).toEqual(c.expected)
      expect(result.recordable).toEqual(recordableIn(c))
    },
  )

  test('a flat the user has no access to is not recordable', async () => {
    await setUp(standingCases[1])

    expect(await plans.canRecord('jussi', 'a')).toBe(false)
    expect(await plans.canRecord('annika', 'missing')).toBe(false)
  })
})

describe('Holding Kotivalo Plus', () => {
  test('A granted user has Plus', async () => {
    await grantPlus('annika')

    expect(await plans.hasPlus('annika')).toBe(true)
  })

  test('A user without a grant is on the free tier', async () => {
    expect(await plans.hasPlus('jussi')).toBe(false)
  })

  test('Removing the grant ends Plus', async () => {
    await grantPlus('annika')
    await removePlus('annika')

    expect(await plans.hasPlus('annika')).toBe(false)
  })
})

/** `userId` owns a new flat, as the add flat form does. */
async function ownFlat(userId: string, streetAddress: string) {
  const { id } = await propertyRepository(db).create(
    userId,
    {
      streetAddress,
      postcode: '33100',
      city: 'Tampere',
      roomCount: 2,
      floorArea: 485,
    },
    now,
    '2022-06-12',
  )
  return id
}

/** Annika and Jussi, each with the given share, from 2025-03-01. */
async function split(
  propertyId: string,
  annika: number,
  jussi: number,
  period: { currentStart: string; from: string } = {
    currentStart: '2022-06-12',
    from: '2025-03-01',
  },
) {
  await env.DB.prepare(
    "INSERT OR IGNORE INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'jussi', 'member', 0)",
  )
    .bind(propertyId)
    .run()
  return ownershipRepository(db).change({
    propertyId,
    actorId: 'annika',
    ...period,
    reason: 'sale',
    split: [
      { userId: 'annika', share: annika },
      { userId: 'jussi', share: jussi },
    ],
    removeAccess: [],
  })
}

describe('Flats covered by Plus', () => {
  test('A co-owner covers the flat while the share lasts', async () => {
    await grantPlus('annika')
    const kuusikuja = await ownFlat('annika', 'Kuusikuja 3 B 12')
    await split(kuusikuja, 5000, 5000)

    expect(await plans.canRecord('jussi', kuusikuja)).toBe(true)
    expect((await plans.standing('jussi')).counted).toBe(0)
  })

  test("A 0 % share doesn't cover", async () => {
    await grantPlus('annika')
    const hallilantie = await ownFlat('jussi', 'Hallilantie 12 B 8')
    await env.DB.prepare(
      "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'annika', 'member', 0)",
    )
      .bind(hallilantie)
      .run()

    const standing = await plans.standing('jussi')

    expect(standing.flats.get(hallilantie)).toBe('active')
    expect(standing.counted).toBe(1)
  })

  test("Coverage ends with the holder's share", async () => {
    await grantPlus('annika')
    const kuusikuja = await ownFlat('annika', 'Kuusikuja 3 B 12')
    await split(kuusikuja, 5000, 5000)
    expect((await plans.standing('jussi')).counted).toBe(0)

    await split(kuusikuja, 0, 10000, {
      currentStart: '2025-03-01',
      from: '2026-01-01',
    })

    const standing = await plans.standing('jussi')
    expect(standing.counted).toBe(1)
    expect(standing.flats.get(kuusikuja)).toBe('active')
  })

  test("Coverage ends with the holder's Plus", async () => {
    await grantPlus('annika')
    const kuusikuja = await ownFlat('annika', 'Kuusikuja 3 B 12')
    await split(kuusikuja, 5000, 5000)

    await removePlus('annika')

    expect((await plans.standing('jussi')).counted).toBe(1)
    expect((await plans.standing('annika')).counted).toBe(1)
  })
})

describe.each([
  "The free tier's flat limit",
  "Flats over the free tier's limit",
  'What a read-only flat allows',
])('%s', (requirement) => {
  test.each(
    titled(
      standingCases.filter((c) => c.scenario?.requirement === requirement),
    ),
  )('$title', async ({ c }) => {
    const result = await answer(c)

    expect(result.standing).toEqual(c.expected)
    expect(result.recordable).toEqual(recordableIn(c))
  })
})
