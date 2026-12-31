import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { setDisplayName } from '#/features/authentication/display-name.server'
import { userRepository } from '#/features/authentication/user.repository.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { atomicallyAll, createDb } from '#/server/platform/db.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { ENTRIES, type Entry } from './entries'
import { hasNews, markSeen } from './whats-new.server'

const db = createDb(env.DB)
const users = userRepository(db)
const plans = planRepository(db)
const now = new Date(Date.UTC(2027, 0, 11, 10))
const newest = ENTRIES[0].id

/** A list whose newest big entry is of a Plus feature. */
const plusNews: Entry[] = [
  {
    id: 'plus',
    month: '2027-01',
    size: 'big',
    plus: true,
    guide: 'tilasto',
  },
  { id: 'old', month: '2026-12', size: 'improvement', plus: false },
]

async function seenOf(userId: string): Promise<string | null | undefined> {
  return (await users.accountFor(userId))?.whatsNewSeen
}

async function mark(userId: string, id: string) {
  const { log, lines } = createCaptureLogger()
  await markSeen(
    {
      userId,
      seen: (await seenOf(userId)) ?? null,
      users,
      log,
      now: () => now,
    },
    id,
  )
  return lines
}

async function news(userId: string, entries?: Entry[]) {
  return hasNews(
    (await seenOf(userId)) ?? null,
    () => plans.usesPlus(userId),
    entries,
  )
}

/** Kuusikuja 3 B 12, owned by Annika and Jussi. */
async function sharedFlat(): Promise<void> {
  await env.DB.prepare(
    "INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at) VALUES ('kuusikuja', 'Kuusikuja 3 B 12', '33100', 'Tampere', 2, 485, 0, 0)",
  ).run()
  for (const userId of ['annika', 'jussi']) {
    await env.DB.prepare(
      "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES ('kuusikuja', ?, 'owner', 0)",
    )
      .bind(userId)
      .run()
  }
}

beforeEach(async () => {
  await emptyTables(
    'plus_subscriptions',
    'property_access',
    'properties',
    'user',
  )
  for (const id of ['annika', 'jussi', 'pekka']) {
    await addTestUser(id)
  }
})

describe('The dot for what is new', () => {
  test('A Plus feature for a user without Plus', async () => {
    expect(await news('pekka', plusNews)).toBe(false)
    await grantPlus('pekka')
    expect(await news('pekka', plusNews)).toBe(true)
  })

  test('A Plus feature on a covered flat', async () => {
    await sharedFlat()
    expect(await news('jussi', plusNews)).toBe(false)

    await grantPlus('annika')

    expect(await news('jussi', plusNews)).toBe(true)
    expect(await news('pekka', plusNews)).toBe(false)
  })

  test('asks for the plan only when the unseen entries are all Plus', async () => {
    let asked = 0
    const usesPlus = () => {
      asked += 1
      return Promise.resolve(true)
    }

    expect(await hasNews(null, usesPlus)).toBe(true)
    expect(await hasNews(newest, usesPlus, ENTRIES)).toBe(false)
    expect(asked).toBe(0)
  })
})

describe('Opening the page marks what is new as seen', () => {
  test('Opening the page clears the dot', async () => {
    expect(await news('annika')).toBe(true)

    const lines = await mark('annika', newest)

    expect(await news('annika')).toBe(false)
    expect(lines).toEqual([
      expect.objectContaining({
        level: 'info',
        event: 'whats_new.seen',
        entry: newest,
      }),
    ])
  })

  test("An old page doesn't bring the dot back", async () => {
    await mark('annika', newest)

    const lines = await mark('annika', ENTRIES[1].id)

    expect(await seenOf('annika')).toBe(newest)
    expect(lines).toEqual([])
  })

  test('An unknown entry is ignored', async () => {
    await mark('annika', 'not-an-entry')
    expect(await seenOf('annika')).toBeNull()

    await mark('annika', newest)
    await mark('annika', 'not-an-entry')
    expect(await seenOf('annika')).toBe(newest)
  })

  test('The seen entry goes with the account', async () => {
    await mark('annika', newest)

    await atomicallyAll(
      db,
      users.anonymiseStatements(
        'annika',
        'annika@example.com',
        now,
        [],
        'change-email-otp-annika:',
      ),
    )

    expect(await seenOf('annika')).toBeNull()
  })
})

describe('A new account has nothing new', () => {
  async function name(value: string) {
    await setDisplayName(
      {
        userId: 'annika',
        users,
        log: createCaptureLogger().log,
        now: () => now,
      },
      value,
    )
  }

  test('A new user has no dot', async () => {
    await name('Annika')

    expect(await seenOf('annika')).toBe(newest)
    expect(await news('annika')).toBe(false)
  })

  test('Changing the name marks nothing', async () => {
    await env.DB.prepare("UPDATE user SET name = 'Annika'").run()

    await name('Anni')

    expect(await seenOf('annika')).toBeNull()
    expect(await news('annika')).toBe(true)
  })
})
