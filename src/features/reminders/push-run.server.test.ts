// The push run end to end (openspec: reminders; design.md, decision 6), with
// the capture transport or a fake sender for the push services' answers.
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { createDb } from '#/server/platform/db.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import {
  capturedEmails,
  createCaptureSender,
} from '#/server/platform/mailer.server'
import {
  capturedPushes,
  createCapturePushSender,
  createWebPushSender,
} from '#/server/platform/push.server'
import { PushError, type SendPush } from '#/server/push/message'
import { browserKeys } from '#/test/push'
import { landlord } from '#/test/reminders.server'
import { emptyTables } from '#/test/users.server'
import { runDailyReminders } from './daily.server'
import type { RunResult } from './reminders.server'
import { newVapidKeys } from '../../../scripts/push/keys'

const db = createDb(env.DB)
const appUrl = 'https://kotivalo.example'

const endpoint = (userId: string, device = 1) =>
  `https://fcm.googleapis.com/fcm/send/${userId}-${String(device)}`

/** Turns push reminders on on a user's `devices` devices. */
async function subscribe(userId: string, devices = 1) {
  for (let n = 1; n <= devices; n += 1) {
    await env.DB.prepare(
      "INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, created_at) VALUES (?, ?, ?, 'key', 'auth', ?)",
    )
      .bind(`${userId}-${String(n)}`, userId, endpoint(userId, n), n)
      .run()
  }
}

function run(
  today: string,
  channel: 'email' | 'push' = 'push',
  options: { sendPush?: SendPush; maxPushes?: number } = {},
) {
  const { log, lines } = createCaptureLogger()
  const result: Promise<RunResult> = runDailyReminders({
    db,
    sendEmail: createCaptureSender({ log: false }),
    createSendPush: () => options.sendPush ?? createCapturePushSender(),
    log,
    today,
    options: {
      appUrl,
      channel,
      sleep: () => Promise.resolve(),
      ...(options.maxPushes === undefined
        ? {}
        : { maxPushes: options.maxPushes }),
    },
  })
  return { result, lines }
}

const pushedTo = () => capturedPushes.all().map((push) => push.endpoint)

const records = async () =>
  (
    await env.DB.prepare(
      'SELECT user_id, channel, first_sent_on, repeated_on FROM sent_reminders ORDER BY user_id, channel',
    ).all<{
      user_id: string
      channel: string
      first_sent_on: string
      repeated_on: string | null
    }>()
  ).results

const subscriptions = async () =>
  (
    await env.DB.prepare(
      'SELECT endpoint FROM push_subscriptions ORDER BY endpoint',
    ).all<{ endpoint: string }>()
  ).results.map((row) => row.endpoint)

/** A sender that fails as given for some endpoints and accepts the rest. */
function failingFor(failures: Partial<Record<string, PushError>>): {
  send: SendPush
  sent: string[]
} {
  const sent: string[] = []
  return {
    sent,
    send: (message) => {
      const failure = failures[message.to.endpoint]
      if (failure) {
        return Promise.reject(failure)
      }
      sent.push(message.to.endpoint)
      return Promise.resolve()
    },
  }
}

beforeEach(async () => {
  capturedEmails.clear()
  capturedPushes.clear()
  await emptyTables(
    'sent_reminders',
    'push_subscriptions',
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

describe("Who gets a flat's reminders", () => {
  test('Push without email', async () => {
    const annika = await landlord(1)
    await env.DB.prepare('UPDATE user SET reminder_emails = 0 WHERE id = ?')
      .bind(annika)
      .run()
    await subscribe(annika)

    await run('2027-01-06', 'email').result
    await run('2027-01-06', 'push').result

    expect(capturedEmails.all()).toEqual([])
    expect(pushedTo()).toEqual([endpoint(annika)])
  })

  test('Both channels', async () => {
    const annika = await landlord(1)
    await subscribe(annika)

    await run('2027-01-06', 'email').result
    await run('2027-01-06', 'push').result

    expect(capturedEmails.all().map((e) => e.to)).toEqual([
      `${annika}@example.com`,
    ])
    expect(pushedTo()).toEqual([endpoint(annika)])
  })

  test('a user without a device gets no push', async () => {
    await landlord(1)

    const result = await run('2027-01-06').result

    expect(result).toEqual({ sent: 0, leftOver: 0, failed: 0, devices: 0 })
    expect(capturedPushes.all()).toEqual([])
  })
})

describe('Each reminder is sent once and repeated once', () => {
  test('A device turned on later still gets the reminder by push', async () => {
    const annika = await landlord(1)
    await run('2027-01-06', 'email').result
    await subscribe(annika)
    capturedEmails.clear()

    await run('2027-01-08', 'push').result
    await run('2027-01-08', 'email').result

    expect(pushedTo()).toEqual([endpoint(annika)])
    expect(capturedEmails.all()).toEqual([])
    expect(
      (await records()).map((r) => `${r.channel} ${r.first_sent_on}`),
    ).toEqual(['email 2027-01-06', 'push 2027-01-08'])
  })

  test('a second push run on the same day sends nothing new', async () => {
    const annika = await landlord(1)
    await subscribe(annika)
    await run('2027-01-06').result
    capturedPushes.clear()

    const result = await run('2027-01-06').result

    expect(result.sent).toBe(0)
    expect(capturedPushes.all()).toEqual([])
  })

  test('still unpaid a week later, the push is repeated once', async () => {
    const annika = await landlord(1)
    await subscribe(annika)
    await run('2027-01-06').result
    capturedPushes.clear()

    await run('2027-01-13').result
    await run('2027-01-14').result

    expect(capturedPushes.all()).toHaveLength(1)
    expect(capturedPushes.all()[0].payload).toMatchObject({
      title: 'Toinen muistutus: Vuokra myöhässä',
    })
  })
})

describe('The record of sent reminders', () => {
  test('Each channel has its own record', async () => {
    const annika = await landlord(1)
    await subscribe(annika)

    await run('2027-01-06', 'email').result
    await run('2027-01-06', 'push').result

    expect(await records()).toEqual([
      {
        user_id: annika,
        channel: 'email',
        first_sent_on: '2027-01-06',
        repeated_on: null,
      },
      {
        user_id: annika,
        channel: 'push',
        first_sent_on: '2027-01-06',
        repeated_on: null,
      },
    ])
  })

  test('the push run deletes old push records only', async () => {
    const annika = await landlord(1)
    await subscribe(annika)
    await run('2027-01-06', 'email').result
    await run('2027-01-06', 'push').result

    await run('2027-03-07', 'push').result

    // Later months' rents are late by then too: only January's records count.
    expect(
      (await records())
        .filter((r) => r.first_sent_on === '2027-01-06')
        .map((r) => r.channel),
    ).toEqual(['email'])
  })
})

describe('The reminder notification', () => {
  test('One reminder', async () => {
    const annika = await landlord(1)
    await subscribe(annika)
    const flat = `${annika}-flat-0`

    await run('2027-01-06').result

    expect(capturedPushes.all()).toEqual([
      {
        endpoint: endpoint(annika),
        payload: {
          title: 'Vuokra myöhässä',
          body: `Koivupolku ${flat}`,
          path: `/properties/${flat}/rent/t-${flat}/2027-01`,
          tag: 'kotivalo-reminders',
        },
      },
    ])
    expect(JSON.stringify(capturedPushes.all())).not.toMatch(
      /Mikko|Lehtinen|890/,
    )
  })

  test('Two flats in one notification', async () => {
    const annika = await landlord(1, 2)
    await subscribe(annika)

    await run('2027-01-06').result

    expect(capturedPushes.all()).toHaveLength(1)
    const payload = capturedPushes.all()[0].payload as {
      title: string
      body: string
    }
    expect(payload.title).toBe('2 muistutusta')
    expect(payload.body.split('\n')).toHaveLength(2)
  })

  test("The notification follows the user's language", async () => {
    const annika = await landlord(1)
    await env.DB.prepare("UPDATE user SET locale = 'sv' WHERE id = ?")
      .bind(annika)
      .run()
    await subscribe(annika)

    await run('2027-01-06').result

    expect(capturedPushes.all()[0].payload).toMatchObject({
      title: 'Hyran försenad',
    })
  })

  test('No notification without reminders', async () => {
    const annika = await landlord(1)
    await subscribe(annika)

    // The January rent is due on the 5th: nothing is late on the 4th.
    const result = await run('2027-01-04').result

    expect(result.sent).toBe(0)
    expect(capturedPushes.all()).toEqual([])
  })

  test('Every device gets the notification', async () => {
    const annika = await landlord(1)
    await subscribe(annika, 2)

    const { result, lines } = run('2027-01-06')
    await result

    expect(pushedTo().sort()).toEqual([
      endpoint(annika, 1),
      endpoint(annika, 2),
    ])
    expect(lines).toContainEqual(
      expect.objectContaining({
        event: 'reminders.push_sent',
        userId: annika,
        count: 1,
        devices: 2,
      }),
    )
  })

  test('the log lines have no endpoints, names, addresses or amounts', async () => {
    const annika = await landlord(1)
    await subscribe(annika)

    const { result, lines } = run('2027-01-06')
    await result

    // Without the time, whose milliseconds can be the amount's digits.
    const text = JSON.stringify(lines.map((line) => ({ ...line, time: '' })))
    expect(text).not.toMatch(/fcm|Koivupolku|Mikko|890|Vuokra/)
  })
})

describe('Limits of the push reminder run', () => {
  test('Twenty push messages a run', async () => {
    const users: string[] = []
    for (let n = 1; n <= 20; n += 1) {
      const id = await landlord(n)
      users.push(id)
      await subscribe(id, n === 20 ? 2 : 1)
    }

    const first = await run('2027-01-06').result

    expect(first).toEqual({ sent: 19, leftOver: 1, failed: 0, devices: 19 })
    expect(pushedTo()).not.toContain(endpoint(users[19], 1))
    capturedPushes.clear()

    const second = await run('2027-01-07').result

    expect(second).toMatchObject({ sent: 1, leftOver: 0, devices: 2 })
    expect(pushedTo().sort()).toEqual([
      endpoint(users[19], 1),
      endpoint(users[19], 2),
    ])
  })

  test("A failed push doesn't stop the others", async () => {
    const ids = [await landlord(1), await landlord(2), await landlord(3)]
    for (const id of ids) {
      await subscribe(id)
    }
    const sender = failingFor({
      [endpoint(ids[1])]: new PushError('unavailable', 'The service is down'),
    })

    const { result, lines } = run('2027-01-06', 'push', {
      sendPush: sender.send,
    })

    expect(await result).toMatchObject({ sent: 2, failed: 1 })
    expect(sender.sent).toEqual([endpoint(ids[0]), endpoint(ids[2])])
    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'warn',
        event: 'reminders.push_failed',
        userId: ids[1],
        failure: 'unavailable',
      }),
    )
    expect((await records()).map((r) => r.user_id)).toEqual([ids[0], ids[2]])
  })

  test('a refused or unauthorised push is logged as an error', async () => {
    const ids = [await landlord(1), await landlord(2)]
    for (const id of ids) {
      await subscribe(id)
    }
    const sender = failingFor({
      [endpoint(ids[0])]: new PushError('rejected', 'Bad request'),
      [endpoint(ids[1])]: new PushError('unauthorized', 'Bad key'),
    })

    const { result, lines } = run('2027-01-06', 'push', {
      sendPush: sender.send,
    })
    await result

    expect(
      lines
        .filter((line) => line.event === 'reminders.push_failed')
        .map((line) => `${line.level} ${String(line.failure)}`),
    ).toEqual(['error rejected', 'error unauthorized'])
  })

  test('the run logs what it did', async () => {
    const annika = await landlord(1)
    await subscribe(annika)

    const { result, lines } = run('2027-01-06')
    await result

    expect(lines).toContainEqual(
      expect.objectContaining({
        event: 'reminders.push_run_completed',
        sent: 1,
        devices: 1,
        leftOver: 0,
      }),
    )
  })

  test('a missing key fails the push run, logged, not thrown', async () => {
    const { log, lines } = createCaptureLogger()

    const result = await runDailyReminders({
      db,
      sendEmail: createCaptureSender({ log: false }),
      createSendPush: () => {
        throw new Error('VAPID_PRIVATE_KEY is not set')
      },
      log,
      today: '2027-01-06',
      options: { appUrl, channel: 'push' },
    })

    expect(result.sent).toBe(0)
    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'error',
        event: 'reminders.push_run_failed',
      }),
    )
  })
})

describe('Push subscriptions only to known push services', () => {
  test('A gone subscription is deleted', async () => {
    const annika = await landlord(1)
    await subscribe(annika)
    const sender = failingFor({
      [endpoint(annika)]: new PushError('gone', 'Gone'),
    })

    const { result, lines } = run('2027-01-06', 'push', {
      sendPush: sender.send,
    })

    expect(await result).toMatchObject({ sent: 0, failed: 1 })
    expect(await subscriptions()).toEqual([])
    expect(lines).toContainEqual(
      expect.objectContaining({
        event: 'reminders.push_subscription_gone',
        userId: annika,
      }),
    )
    expect(await records()).toEqual([])
  })

  test("A subscription whose keys can't be used is deleted", async () => {
    // The run's order puts user-001 first; one slot a run.
    const annika = await landlord(1)
    const jussi = await landlord(2)
    await subscribe(annika)
    await subscribe(jussi)
    const sent: string[] = []
    const sendPush = createWebPushSender({
      keys: await newVapidKeys(),
      subject: appUrl,
      fetch: (input) => {
        sent.push(input instanceof Request ? input.url : input.toString())
        return Promise.resolve(new Response(null, { status: 201 }))
      },
    })
    // Jussi's keys are a browser's; Annika's stay as stored, 'key' and 'auth'.
    const browser = await browserKeys()
    await env.DB.prepare(
      'UPDATE push_subscriptions SET p256dh = ?, auth = ? WHERE user_id = ?',
    )
      .bind(browser.subscription.p256dh, browser.subscription.auth, jussi)
      .run()

    const first = await run('2027-01-06', 'push', { sendPush, maxPushes: 1 })
      .result

    expect(first).toMatchObject({ sent: 0, failed: 1, leftOver: 1 })
    expect(await subscriptions()).toEqual([endpoint(jussi)])

    const second = await run('2027-01-07', 'push', { sendPush, maxPushes: 1 })
      .result

    expect(second).toMatchObject({ sent: 1, leftOver: 0 })
    expect(sent).toEqual([endpoint(jussi)])
  })

  test('a gone device doesn’t undo the delivery to another', async () => {
    const annika = await landlord(1)
    await subscribe(annika, 2)
    const sender = failingFor({
      [endpoint(annika, 1)]: new PushError('gone', 'Gone'),
    })

    const result = await run('2027-01-06', 'push', { sendPush: sender.send })
      .result

    expect(result).toMatchObject({ sent: 1, devices: 1 })
    expect(await subscriptions()).toEqual([endpoint(annika, 2)])
    expect((await records()).map((r) => r.channel)).toEqual(['push'])
  })
})
