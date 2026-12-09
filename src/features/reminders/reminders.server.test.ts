import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { EmailError, type SendEmail } from '#/server/email/email'
import { createDb } from '#/server/platform/db.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import {
  capturedEmails,
  createCaptureSender,
} from '#/server/platform/mailer.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { runDailyReminders } from './daily.server'
import { reminderEmail } from './digest'
import { REMINDER_LOAD_QUERIES } from './limits'
import type { RunResult } from './reminders.server'

// The real digest, which one test makes fail for one user.
vi.mock('./digest', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./digest')>()
  return { ...actual, reminderEmail: vi.fn(actual.reminderEmail) }
})

const db = createDb(env.DB)
const appUrl = 'https://kotivalo.example'

/** A user with Plus who owns a flat whose January 2027 rent is unpaid. */
async function landlord(n: number, flats = 1) {
  const id = `user-${String(n).padStart(3, '0')}`
  await addTestUser(id)
  await grantPlus(id)
  await env.DB.prepare('UPDATE user SET name = ? WHERE id = ?')
    .bind(`Omistaja ${String(n)}`, id)
    .run()
  for (let f = 0; f < flats; f += 1) {
    await flatWithTenant(id, `${id}-flat-${String(f)}`)
  }
  return id
}

async function flatWithTenant(ownerId: string, flatId: string) {
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at) VALUES (?, ?, '33100', 'Tampere', 2, 485, 0, 0)",
    ).bind(flatId, `Koivupolku ${flatId}`),
    env.DB.prepare(
      "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, ?, 'owner', 0)",
    ).bind(flatId, ownerId),
    env.DB.prepare(
      "INSERT INTO ownership_periods (id, property_id, user_id, share, valid_from) VALUES (?, ?, ?, 10000, '2020-01-01')",
    ).bind(`op-${flatId}`, flatId, ownerId),
    env.DB.prepare(
      `INSERT INTO tenancies (id, property_id, tenant_name, contract_type, contract_made, valid_from, due_day, created_by, created_at, updated_at)
       VALUES (?, ?, 'Mikko Lehtinen', 'open_ended', '2026-12-01', '2027-01-01', 5, ?, 0, 0)`,
    ).bind(`t-${flatId}`, flatId, ownerId),
    env.DB.prepare(
      "INSERT INTO tenancy_rents (id, tenancy_id, amount, valid_from) VALUES (?, ?, 89000, '2027-01-01')",
    ).bind(`tr-${flatId}`, `t-${flatId}`),
  ])
}

function run(
  today: string,
  options: {
    sendEmail?: SendEmail
    database?: ReturnType<typeof createDb>
    onlyUserId?: string
  } = {},
) {
  const { log, lines } = createCaptureLogger()
  const result: Promise<RunResult> = runDailyReminders({
    db: options.database ?? db,
    sendEmail: options.sendEmail ?? createCaptureSender({ log: false }),
    log,
    today,
    options: {
      appUrl,
      sleep: () => Promise.resolve(),
      ...(options.onlyUserId === undefined
        ? {}
        : { onlyUserId: options.onlyUserId }),
    },
  })
  return { result, lines }
}

const sentTo = () => capturedEmails.all().map((email) => email.to)

const records = async (userId?: string) =>
  (
    await env.DB.prepare(
      `SELECT user_id, kind, subject, first_sent_on, repeated_on FROM sent_reminders ${
        userId === undefined ? '' : `WHERE user_id = '${userId}'`
      } ORDER BY user_id, subject`,
    ).all<{
      user_id: string
      kind: string
      subject: string
      first_sent_on: string
      repeated_on: string | null
    }>()
  ).results

/**
 * A database that counts what reaches D1: each statement run alone, and each
 * batch as one (Drizzle prepares a batch's statements, then batches them).
 */
function countingDb() {
  const counter = { prepared: 0, batches: 0, batched: 0 }
  const d1 = Object.assign(Object.create(env.DB) as D1Database, {
    prepare: (query: string) => {
      counter.prepared += 1
      return env.DB.prepare(query)
    },
    batch: <T>(statements: D1PreparedStatement[]) => {
      counter.batches += 1
      counter.batched += statements.length
      return env.DB.batch<T>(statements)
    },
  })
  const queries = () => counter.prepared - counter.batched + counter.batches
  return { database: createDb(d1), counter, queries }
}

beforeEach(async () => {
  capturedEmails.clear()
  await emptyTables(
    'sent_reminders',
    'rent_payments',
    'tenancy_rents',
    'tenancies',
    'ownership_periods',
    'plus_subscriptions',
    'property_access',
    'properties',
    'user',
  )
})

/** Jussi, without Plus, owns 4000 of Annika's flat with a tenant. */
async function withJussi(flatId: string) {
  await addTestUser('jussi')
  await env.DB.batch([
    env.DB.prepare(
      'UPDATE ownership_periods SET share = 6000 WHERE property_id = ?',
    ).bind(flatId),
    env.DB.prepare(
      "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES (?, 'jussi', 'owner', 0)",
    ).bind(flatId),
    env.DB.prepare(
      "INSERT INTO ownership_periods (id, property_id, user_id, share, valid_from) VALUES (?, ?, 'jussi', 4000, '2020-01-01')",
    ).bind(`op-jussi-${flatId}`, flatId),
  ])
}

describe("Who gets a flat's reminders", () => {
  test("A flat Plus doesn't cover gets no reminders", async () => {
    await addTestUser('annika')
    await flatWithTenant('annika', 'koivupolku')
    await withJussi('koivupolku')

    const result = await run('2027-01-06').result

    expect(result).toEqual({ sent: 0, leftOver: 0, failed: 0 })
    expect(capturedEmails.all()).toEqual([])
  })

  test('An owner who turned reminders off gets none', async () => {
    await addTestUser('annika')
    await grantPlus('annika')
    await flatWithTenant('annika', 'koivupolku')
    await withJussi('koivupolku')
    await env.DB.prepare(
      "UPDATE user SET reminder_emails = 0 WHERE id = 'jussi'",
    ).run()

    await run('2027-01-06').result

    expect(sentTo()).toEqual(['annika@example.com'])
  })
})

describe('Limits of the daily reminder run', () => {
  test('Forty emails a run', async () => {
    for (let n = 1; n <= 45; n += 1) {
      await landlord(n)
    }

    const first = run('2027-01-06')
    const result = await first.result

    expect(result).toEqual({ sent: 40, leftOver: 5, failed: 0 })
    expect(capturedEmails.all()).toHaveLength(40)
    expect(first.lines).toContainEqual(
      expect.objectContaining({
        event: 'reminders.run_completed',
        sent: 40,
        leftOver: 5,
      }),
    )

    capturedEmails.clear()
    const second = await run('2027-01-07').result
    expect(second).toEqual({ sent: 5, leftOver: 0, failed: 0 })
    expect(sentTo().sort()).toEqual(
      ['user-041', 'user-042', 'user-043', 'user-044', 'user-045'].map(
        (id) => `${id}@example.com`,
      ),
    )
  })

  test('more covered flats than D1 binds in one query still get their reminders', async () => {
    // 1 April reads the ownership too, with the flats' data.
    const id = await landlord(1, 101)

    const { result, lines } = run('2027-04-01')

    expect(await result).toEqual({ sent: 1, leftOver: 0, failed: 0 })
    expect(lines).not.toContainEqual(
      expect.objectContaining({ event: 'reminders.run_failed' }),
    )
    expect(sentTo()).toEqual([`${id}@example.com`])
    // The tax season comes from the ownership, the rent late from the data.
    const kinds = (await records(id)).map((r) => r.kind)
    expect(kinds.filter((k) => k === 'tax_season')).toHaveLength(101)
    expect(kinds.filter((k) => k === 'rent_late')).toHaveLength(101)
  })

  test('a run of 25 emails records them in 3 batches', async () => {
    for (let n = 1; n <= 25; n += 1) {
      await landlord(n)
    }
    const { database, counter } = countingDb()

    const { result, lines } = run('2027-01-06', { database })

    expect(await result).toEqual({ sent: 25, leftOver: 0, failed: 0 })
    // 10, 10 and the last 5; nothing else in the run is a batch.
    expect(counter.batches).toBe(3)
    expect((await records()).map((r) => r.user_id)).toEqual(
      Array.from(
        { length: 25 },
        (_, i) => `user-${String(i + 1).padStart(3, '0')}`,
      ),
    )
    expect(
      lines.filter((line) => line.event === 'reminders.sent'),
    ).toHaveLength(25)
  })

  test('a run stays within D1’s queries per invocation', async () => {
    // 1 April reads the ownership too; 90 flats fill one chunk of every read.
    const id = await landlord(1, 90)
    const { database, queries } = countingDb()

    expect(await run('2027-04-01', { database }).result).toEqual({
      sent: 1,
      leftOver: 0,
      failed: 0,
    })
    // The old records' delete, the load and one record batch.
    expect(queries()).toBe(1 + REMINDER_LOAD_QUERIES + 1)
    expect((await records(id)).length).toBe(180)
  })

  test('a failed record batch is logged and the run goes on', async () => {
    for (let n = 1; n <= 12; n += 1) {
      await landlord(n)
    }
    let batches = 0
    const failFirst = createDb(
      Object.assign(Object.create(env.DB) as D1Database, {
        prepare: (query: string) => env.DB.prepare(query),
        batch: <T>(statements: D1PreparedStatement[]) => {
          batches += 1
          return batches === 1
            ? Promise.reject(new Error('D1 is busy'))
            : env.DB.batch<T>(statements)
        },
      }),
    )

    const { result, lines } = run('2027-01-06', { database: failFirst })

    expect(await result).toEqual({ sent: 12, leftOver: 0, failed: 0 })
    const failed = lines.filter(
      (line) => line.event === 'reminders.record_failed',
    )
    expect(failed).toHaveLength(10)
    expect(failed[0]).toEqual(
      expect.objectContaining({ level: 'error', userId: 'user-001' }),
    )
    expect(lines).toContainEqual(
      expect.objectContaining({ event: 'reminders.run_completed', sent: 12 }),
    )
    expect((await records()).map((r) => r.user_id)).toEqual([
      'user-011',
      'user-012',
    ])
  })

  test('The quota stops the run', async () => {
    for (let n = 1; n <= 5; n += 1) {
      await landlord(n)
    }
    let calls = 0
    const quota: SendEmail = (message) => {
      calls += 1
      if (calls === 3) {
        return Promise.reject(new EmailError('quota', 'daily quota used up'))
      }
      return createCaptureSender({ log: false })(message)
    }

    const { result, lines } = run('2027-01-06', { sendEmail: quota })
    const outcome = await result

    expect(calls).toBe(3)
    expect(outcome).toEqual({ sent: 2, leftOver: 2, failed: 1 })
    expect(lines).toContainEqual(
      expect.objectContaining({
        event: 'reminders.quota_reached',
        level: 'warn',
        userId: 'user-003',
      }),
    )
    expect((await records()).map((r) => r.user_id)).toEqual([
      'user-001',
      'user-002',
    ])
  })

  test("One failed email doesn't stop the others", async () => {
    for (let n = 1; n <= 3; n += 1) {
      await landlord(n)
    }
    const rejectSecond: SendEmail = (message) =>
      message.to === 'user-002@example.com'
        ? Promise.reject(new EmailError('rejected', 'invalid address'))
        : createCaptureSender({ log: false })(message)

    const { result, lines } = run('2027-01-06', { sendEmail: rejectSecond })

    expect(await result).toEqual({ sent: 2, leftOver: 0, failed: 1 })
    expect(sentTo()).toEqual(['user-001@example.com', 'user-003@example.com'])
    expect(lines).toContainEqual(
      expect.objectContaining({
        event: 'reminders.send_failed',
        level: 'warn',
        userId: 'user-002',
      }),
    )
    expect((await records()).map((r) => r.user_id)).toEqual([
      'user-001',
      'user-003',
    ])
  })

  test("an email that can't be built doesn't stop the others", async () => {
    for (let n = 1; n <= 3; n += 1) {
      await landlord(n)
    }
    const { reminderEmail: real } =
      await vi.importActual<typeof import('./digest')>('./digest')
    const build = vi.mocked(reminderEmail)
    build.mockImplementationOnce(real)
    build.mockImplementationOnce(() => {
      throw new Error('Email links must be http(s), got ftp:')
    })

    const { result, lines } = run('2027-01-06')

    expect(await result).toEqual({ sent: 2, leftOver: 0, failed: 1 })
    expect(sentTo()).toEqual(['user-001@example.com', 'user-003@example.com'])
    expect(lines).toContainEqual(
      expect.objectContaining({
        event: 'reminders.build_failed',
        level: 'error',
        userId: 'user-002',
        errorMessage: 'Email links must be http(s), got ftp:',
      }),
    )
    expect(lines).not.toContainEqual(
      expect.objectContaining({ event: 'reminders.send_failed' }),
    )
    expect((await records()).map((r) => r.user_id)).toEqual([
      'user-001',
      'user-003',
    ])
  })

  test('a rate limit is waited out once', async () => {
    await landlord(1)
    let calls = 0
    const limited: SendEmail = (message) => {
      calls += 1
      return calls === 1
        ? Promise.reject(new EmailError('rate_limited', 'too fast'))
        : createCaptureSender({ log: false })(message)
    }

    const { result } = run('2027-01-06', { sendEmail: limited })

    expect(await result).toEqual({ sent: 1, leftOver: 0, failed: 0 })
    expect(calls).toBe(2)
  })

  test('the log lines have no names, addresses or amounts', async () => {
    await landlord(1)

    const { result, lines } = run('2027-01-06')
    await result

    const text = JSON.stringify(lines)
    expect(text).not.toContain('@example.com')
    expect(text).not.toContain('Mikko')
    expect(text).not.toContain('890')
    expect(lines).toContainEqual(
      expect.objectContaining({
        event: 'reminders.sent',
        userId: 'user-001',
        count: 1,
      }),
    )
  })

  test('a failure of the run is logged and not thrown', async () => {
    await landlord(1)
    const broken = createDb(
      Object.assign(Object.create(env.DB) as D1Database, {
        prepare: () => {
          throw new Error('database is gone')
        },
        batch: () => Promise.reject(new Error('database is gone')),
      }),
    )

    const { result, lines } = run('2027-01-06', { database: broken })

    expect(await result).toEqual({ sent: 0, leftOver: 0, failed: 0 })
    expect(lines).toContainEqual(
      expect.objectContaining({
        event: 'reminders.run_failed',
        level: 'error',
      }),
    )
  })
})

describe('Each reminder is sent once and repeated once', () => {
  test('A second run on the same day sends nothing new', async () => {
    await landlord(1)

    await run('2027-01-06').result
    capturedEmails.clear()
    const second = await run('2027-01-06').result

    expect(second.sent).toBe(0)
    expect(capturedEmails.all()).toEqual([])
  })

  test('Still unpaid a week later', async () => {
    await landlord(1)

    await run('2027-01-06').result
    capturedEmails.clear()
    for (const day of ['07', '08', '09', '10', '11', '12']) {
      await run(`2027-01-${day}`).result
    }
    expect(capturedEmails.all()).toEqual([])

    await run('2027-01-13').result
    expect(capturedEmails.all()).toHaveLength(1)
    expect(capturedEmails.last()?.text).toContain('Toinen muistutus')
    expect(await records()).toEqual([
      expect.objectContaining({
        subject: 't-user-001-flat-0:2027-01',
        first_sent_on: '2027-01-06',
        repeated_on: '2027-01-13',
      }),
    ])

    capturedEmails.clear()
    await run('2027-01-14').result
    expect(capturedEmails.all()).toEqual([])
  })
})

describe('The daily reminder email', () => {
  test('No email without reminders', async () => {
    await landlord(1)

    const result = await run('2027-01-05').result

    expect(result).toEqual({ sent: 0, leftOver: 0, failed: 0 })
    expect(capturedEmails.all()).toEqual([])
  })

  test('sends one email with the flats of the user and the account link', async () => {
    const id = await landlord(1, 2)

    await run('2027-01-06', { onlyUserId: id }).result

    expect(capturedEmails.all()).toHaveLength(1)
    const [email] = capturedEmails.all()
    expect(email.subject).toBe('Kotivalo: 2 muistutusta')
    expect(email.text).toContain('Koivupolku user-001-flat-0')
    expect(email.text).toContain('Koivupolku user-001-flat-1')
    expect(email.text).toContain('https://kotivalo.example/account')
  })

  test('a user who turned reminders off gets no email', async () => {
    const id = await landlord(1)
    await env.DB.prepare('UPDATE user SET reminder_emails = 0 WHERE id = ?')
      .bind(id)
      .run()

    await run('2027-01-06').result

    expect(capturedEmails.all()).toEqual([])
  })

  test('the test hook’s single account leaves the others alone', async () => {
    await landlord(1)
    await landlord(2)

    await run('2027-01-06', { onlyUserId: 'user-002' }).result

    expect(sentTo()).toEqual(['user-002@example.com'])
    expect((await records()).map((r) => r.user_id)).toEqual(['user-002'])
  })

  test('the test hook’s run deletes old records of its own account only', async () => {
    await landlord(1)
    await landlord(2)
    await run('2027-01-06').result

    await run('2027-03-07', { onlyUserId: 'user-002' }).result

    expect(
      (await records())
        .filter((r) => r.subject.endsWith(':2027-01'))
        .map((r) => r.user_id),
    ).toEqual(['user-001'])
  })
})

describe('The record of sent reminders', () => {
  test('An old record is deleted', async () => {
    const id = await landlord(1)
    const january = async () =>
      (await records(id)).filter((r) => r.subject.endsWith(':2027-01'))
    await run('2027-01-06').result
    expect(await january()).toHaveLength(1)

    await run('2027-03-06').result
    expect(await january()).toHaveLength(1)

    await run('2027-03-07').result
    expect(await january()).toEqual([])
  })

  test("A deleted record doesn't send the reminder again", async () => {
    await landlord(1)
    await run('2027-01-06').result
    capturedEmails.clear()

    await run('2027-03-07').result

    expect(
      capturedEmails.all().filter((email) => email.text.includes('tammikuu')),
    ).toEqual([])
  })

  test('a failed email leaves no record, so it counts as not sent', async () => {
    const id = await landlord(1)
    const failing: SendEmail = () =>
      Promise.reject(new EmailError('unavailable', 'down'))

    await run('2027-01-06', { sendEmail: failing }).result

    expect(await records(id)).toEqual([])
    capturedEmails.clear()
    await run('2027-01-07').result
    expect(capturedEmails.all()).toHaveLength(1)
  })
})

describe('The reminder run reads with a fixed number of queries', () => {
  test('the same number of queries for 1 and 20 flats', async () => {
    await landlord(1, 1)
    const one = countingDb()
    // Nobody is due on 2027-01-05, so only the reads and the cleanup run.
    await run('2027-01-05', { database: one.database }).result

    await emptyTables(
      'rent_payments',
      'tenancy_rents',
      'tenancies',
      'ownership_periods',
      'plus_subscriptions',
      'property_access',
      'properties',
      'user',
    )
    await landlord(1, 20)
    const twenty = countingDb()
    await run('2027-01-05', { database: twenty.database }).result

    expect(one.queries()).toBeGreaterThan(0)
    expect(twenty.queries()).toBe(one.queries())
  })
})
