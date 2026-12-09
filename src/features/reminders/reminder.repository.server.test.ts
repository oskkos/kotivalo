import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { atomicallyAll, createDb } from '#/server/platform/db.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { reminderRepository } from './reminder.repository.server'

const db = createDb(env.DB)
const reminders = reminderRepository(db)
const now = new Date(Date.UTC(2027, 0, 6, 12, 0, 0))

async function flat(id: string, owners: Record<string, string>) {
  await env.DB.prepare(
    "INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at) VALUES (?, 'Kuusikuja 3 B 12', '33100', 'Tampere', 2, 485, 0, 0)",
  )
    .bind(id)
    .run()
  for (const [userId, role] of Object.entries(owners)) {
    await env.DB.prepare(
      'INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, ?, ?, 0)',
    )
      .bind(id, userId, role)
      .run()
  }
}

beforeEach(async () => {
  await emptyTables(
    'sent_reminders',
    'push_subscriptions',
    'plus_subscriptions',
    'property_access',
    'properties',
    'user',
  )
  for (const id of ['annika', 'jussi', 'liisa']) {
    await addTestUser(id)
  }
})

describe('the reminder recipients', () => {
  test('a flat that no one’s Plus covers is left out', async () => {
    await flat('f1', { annika: 'owner' })

    expect(await reminders.recipients('email')).toEqual([])
  })

  test('a covered flat gives its owner without Plus of their own', async () => {
    await grantPlus('annika')
    await flat('f1', { annika: 'owner', jussi: 'owner', liisa: 'member' })

    const rows = await reminders.recipients('email')

    expect(rows.map((row) => `${row.userId}:${row.role}`).sort()).toEqual([
      'annika:owner',
      'jussi:owner',
      'liisa:member',
    ])
    expect(rows[0]).toMatchObject({ archived: false, locale: 'fi' })
  })

  test('a deleted account is left out', async () => {
    await grantPlus('annika')
    await flat('f1', { annika: 'owner', jussi: 'owner' })
    await env.DB.prepare('UPDATE user SET deleted_at = 1 WHERE id = ?')
      .bind('jussi')
      .run()

    expect(
      (await reminders.recipients('email')).map((row) => row.userId),
    ).toEqual(['annika'])
  })

  test('an account with the switch off is left out', async () => {
    await grantPlus('annika')
    await flat('f1', { annika: 'owner', jussi: 'owner' })
    await reminders.setReminderEmails('jussi', false, now)

    expect(
      (await reminders.recipients('email')).map((row) => row.userId),
    ).toEqual(['annika'])
    expect(await reminders.reminderEmailsOf('jussi')).toBe(false)
    expect(await reminders.reminderEmailsOf('annika')).toBe(true)
  })

  test('an archived flat is marked, and one account can be asked for', async () => {
    await grantPlus('annika')
    await flat('f1', { annika: 'owner', jussi: 'owner' })
    await env.DB.prepare(
      "UPDATE property_access SET archived_at = 1 WHERE user_id = 'annika'",
    ).run()

    const rows = await reminders.recipients('email', 'annika')

    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ userId: 'annika', archived: true })
  })

  test('the account page knows whether a flat is covered', async () => {
    await flat('f1', { annika: 'owner' })
    expect(await reminders.hasCoveredFlat('annika')).toBe(false)

    await grantPlus('annika')
    expect(await reminders.hasCoveredFlat('annika')).toBe(true)
    expect(await reminders.hasCoveredFlat('jussi')).toBe(false)
  })

  test('a member of a covered flat has a covered flat', async () => {
    await grantPlus('annika')
    await flat('f1', { annika: 'owner', liisa: 'member' })

    expect(await reminders.hasCoveredFlat('liisa')).toBe(true)
  })
})

describe('the record of sent reminders', () => {
  const first = {
    propertyId: 'f1',
    kind: 'rent_late' as const,
    subject: 't1:2027-01',
    on: '2027-01-06',
  }

  beforeEach(async () => {
    await flat('f1', { annika: 'owner' })
  })

  test('the unique index refuses a second record of the same reminder', async () => {
    await atomicallyAll(
      db,
      reminders.recordStatements('email', 'annika', [first], []),
    )

    await expect(
      atomicallyAll(
        db,
        reminders.recordStatements('email', 'annika', [first], []),
      ),
    ).rejects.toThrow()
  })

  test('a repeat is written on the first send’s record', async () => {
    await atomicallyAll(
      db,
      reminders.recordStatements('email', 'annika', [first], []),
    )
    await atomicallyAll(
      db,
      reminders.recordStatements(
        'email',
        'annika',
        [],
        [{ kind: 'rent_late', subject: 't1:2027-01', on: '2027-01-13' }],
      ),
    )

    expect(await reminders.sentFor('email', ['annika'])).toEqual([
      {
        userId: 'annika',
        kind: 'rent_late',
        subject: 't1:2027-01',
        firstSentOn: '2027-01-06',
        repeatedOn: '2027-01-13',
      },
    ])
    expect(await reminders.sentFor('email', ['jussi'])).toEqual([])
  })

  test('deleteOlderThan keeps the record of day 59 and deletes the one of day 60', async () => {
    await atomicallyAll(
      db,
      reminders.recordStatements(
        'email',
        'annika',
        [
          { ...first, subject: 'a', on: '2027-01-07' },
          { ...first, subject: 'b', on: '2027-01-06' },
        ],
        [],
      ),
    )

    // Run of 2027-03-07: day 60 after the 6th is the cutoff.
    await reminders.deleteOlderThan('email', '2027-01-06')

    expect(
      (await reminders.sentFor('email', ['annika'])).map((r) => r.subject),
    ).toEqual(['a'])
  })

  test('deleteOlderThan for one account keeps the other accounts’ records', async () => {
    await flat('f2', { jussi: 'owner' })
    await atomicallyAll(
      db,
      reminders.recordStatements('email', 'annika', [first], []),
    )
    await atomicallyAll(
      db,
      reminders.recordStatements(
        'email',
        'jussi',
        [{ ...first, propertyId: 'f2' }],
        [],
      ),
    )

    await reminders.deleteOlderThan('email', '2027-01-06', 'annika')

    expect(await reminders.sentFor('email', ['annika'])).toEqual([])
    expect(
      (await reminders.sentFor('email', ['jussi'])).map((r) => r.userId),
    ).toEqual(['jussi'])
  })
})

describe('the push channel', () => {
  const first = {
    propertyId: 'f1',
    kind: 'rent_late' as const,
    subject: 't1:2027-01',
    on: '2027-01-06',
  }

  beforeEach(async () => {
    await grantPlus('annika')
    await flat('f1', { annika: 'owner', jussi: 'owner' })
  })

  async function subscribe(userId: string) {
    await env.DB.prepare(
      "INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, created_at) VALUES (?, ?, ?, 'k', 'a', 0)",
    )
      .bind(`s-${userId}`, userId, `https://fcm.googleapis.com/${userId}`)
      .run()
  }

  test('push recipients are the users with a subscription, whatever their email switch', async () => {
    await env.DB.prepare(
      "UPDATE user SET reminder_emails = 0 WHERE id = 'annika'",
    ).run()
    await subscribe('annika')

    expect(
      (await reminders.recipients('push')).map((row) => row.userId),
    ).toEqual(['annika'])
    expect(
      (await reminders.recipients('email')).map((row) => row.userId),
    ).toEqual(['jussi'])
  })

  test('a user with two devices is one recipient row a flat', async () => {
    await subscribe('annika')
    await env.DB.prepare(
      "INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, created_at) VALUES ('s2', 'annika', 'https://fcm.googleapis.com/two', 'k', 'a', 0)",
    ).run()

    expect(await reminders.recipients('push')).toHaveLength(1)
  })

  test('each channel has its own record', async () => {
    await atomicallyAll(
      db,
      reminders.recordStatements('email', 'annika', [first], []),
    )
    await atomicallyAll(
      db,
      reminders.recordStatements('push', 'annika', [first], []),
    )
    await atomicallyAll(
      db,
      reminders.recordStatements(
        'push',
        'annika',
        [],
        [{ kind: 'rent_late', subject: 't1:2027-01', on: '2027-01-13' }],
      ),
    )

    const email = await reminders.sentFor('email', ['annika'])
    const push = await reminders.sentFor('push', ['annika'])

    expect(email.map((row) => row.repeatedOn)).toEqual([null])
    expect(push.map((row) => row.repeatedOn)).toEqual(['2027-01-13'])
  })

  test('deleting old records of one channel leaves the other', async () => {
    for (const channel of ['email', 'push'] as const) {
      await atomicallyAll(
        db,
        reminders.recordStatements(channel, 'annika', [first], []),
      )
    }

    await reminders.deleteOlderThan('push', '2027-01-06')

    expect(await reminders.sentFor('push', ['annika'])).toEqual([])
    expect(await reminders.sentFor('email', ['annika'])).toHaveLength(1)
  })
})
