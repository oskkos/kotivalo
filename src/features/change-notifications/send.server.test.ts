// The change notification end to end over local D1 (openspec:
// change-notifications), with the capture sender or a fake one for the push
// services' answers.
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { PUSH_TAG } from '#/features/reminders/notification'
import { pushSubscriptionRepository } from '#/features/reminders/push-subscription.repository.server'
import { createDb } from '#/server/platform/db.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import {
  capturedPushes,
  createCapturePushSender,
} from '#/server/platform/push.server'
import { PushError, type SendPush } from '#/server/push/message'
import {
  CHANGE_NOTIFICATION_TABLES,
  deviceEndpoint,
  devices,
  person,
  recordedAt,
  sharedFlat,
} from '#/test/change-notifications.server'
import { emptyTables } from '#/test/users.server'
import type { ChangeKind } from '#/features/change-history/kinds'
import { CHANGE_PUSH_TTL_SECONDS } from './limits'
import { recipientRepository } from './recipient.repository.server'
import {
  changeNotifier,
  sendChangeNotification,
  type ChangeNotificationDeps,
} from './send.server'

const db = createDb(env.DB)
const koivupolku = 'koivupolku'
const at = (time: string) => new Date(`2027-01-06T${time}Z`)

function setup(sendPush: SendPush = createCapturePushSender()) {
  const { log, lines } = createCaptureLogger()
  const deps: ChangeNotificationDeps = {
    recipients: recipientRepository(db),
    pushSubscriptions: pushSubscriptionRepository(db),
    createSend: () => sendPush,
    log,
  }
  /** Records the change as `recordChange` does, then sends its notification. */
  const change = async (
    actorId: string,
    time: string,
    options: { propertyId?: string; kind?: ChangeKind } = {},
  ) => {
    const propertyId = options.propertyId ?? koivupolku
    const kind = options.kind ?? 'transaction.created'
    await recordedAt(propertyId, actorId, at(time), kind)
    await sendChangeNotification(deps, {
      propertyId,
      actorId,
      kind,
      at: at(time),
    })
  }
  return { deps, lines, change }
}

const payloadsTo = (endpoints: readonly string[]) =>
  capturedPushes.to(endpoints).map((push) => push.payload)

/** A sender that fails as given for some endpoints and accepts the rest. */
function failingFor(failures: Record<string, PushError>): SendPush {
  const capture = createCapturePushSender()
  return (message) => {
    const failure = failures[message.to.endpoint] as PushError | undefined
    return failure ? Promise.reject(failure) : capture(message)
  }
}

const subscriptions = async () =>
  (
    await env.DB.prepare(
      'SELECT endpoint FROM push_subscriptions ORDER BY endpoint',
    ).all<{ endpoint: string }>()
  ).results.map((row) => row.endpoint)

beforeEach(async () => {
  capturedPushes.clear()
  await emptyTables(...CHANGE_NOTIFICATION_TABLES)
  await person('jussi')
  await person('annika')
})

const annikaAndJussi = () =>
  sharedFlat(koivupolku, 'Koivupolku 7 A 4', [
    { userId: 'annika' },
    { userId: 'jussi' },
  ])

describe('Who gets a change notification', () => {
  test('A co-owner gets a notification of an entry', async () => {
    await annikaAndJussi()
    const phone = await devices('annika')
    const jussis = await devices('jussi')
    await setup().change('jussi', '10:00:00')
    expect(payloadsTo(phone)).toHaveLength(1)
    expect(payloadsTo(jussis)).toEqual([])
  })

  test('A member with a 0 % share gets it', async () => {
    await person('liisa')
    await sharedFlat(koivupolku, 'Koivupolku 7 A 4', [
      { userId: 'annika' },
      { userId: 'liisa', role: 'member' },
    ])
    const phone = await devices('liisa')
    await setup().change('annika', '10:00:00', {
      kind: 'rent_payment.recorded',
    })
    expect(payloadsTo(phone)).toHaveLength(1)
  })

  test('A user with the switch off gets none', async () => {
    await env.DB.prepare(
      "UPDATE user SET change_notifications = 0 WHERE id = 'annika'",
    ).run()
    await annikaAndJussi()
    await devices('annika')
    await setup().change('jussi', '10:00:00')
    expect(capturedPushes.all()).toEqual([])
  })

  test('A user without a push device gets none', async () => {
    await annikaAndJussi()
    const { change, lines } = setup()
    await change('jussi', '10:00:00')
    expect(capturedPushes.all()).toEqual([])
    expect(lines.map((line) => line.event)).toEqual([])
  })

  test('A user who archived the flat gets none', async () => {
    await person('liisa')
    await sharedFlat(koivupolku, 'Koivupolku 7 A 4', [
      { userId: 'annika', archived: true },
      { userId: 'jussi' },
      { userId: 'liisa' },
    ])
    const annikas = await devices('annika')
    const liisas = await devices('liisa')
    await setup().change('jussi', '10:00:00')
    expect(payloadsTo(liisas)).toHaveLength(1)
    expect(payloadsTo(annikas)).toEqual([])
  })

  test('Every device of a recipient gets it', async () => {
    await annikaAndJussi()
    const phoneAndLaptop = await devices('annika', 2)
    await setup().change('jussi', '10:00:00')
    expect(capturedPushes.all().map((push) => push.endpoint)).toEqual(
      phoneAndLaptop,
    )
  })

  test('A former owner gets none', async () => {
    await person('pekka')
    await sharedFlat(koivupolku, 'Koivupolku 7 A 4', [{ userId: 'jussi' }])
    await env.DB.prepare(
      "INSERT INTO ownership_periods (id, property_id, user_id, share, valid_from, valid_to) VALUES ('op-pekka', ?, 'pekka', 10000, '2020-01-01', '2026-12-31')",
    )
      .bind(koivupolku)
      .run()
    await devices('pekka')
    await setup().change('jussi', '10:00:00')
    expect(capturedPushes.all()).toEqual([])
  })
})

describe('The change notification', () => {
  test('An entry added by a co-owner', async () => {
    await annikaAndJussi()
    const phone = await devices('annika')
    await setup().change('jussi', '10:00:00')
    expect(payloadsTo(phone)).toEqual([
      {
        title: 'Kirjaus lisätty',
        body: 'Jussi · Koivupolku 7 A 4',
        path: `/properties/${koivupolku}/changes`,
        tag: `change:${koivupolku}:jussi`,
        renotify: true,
      },
    ])
  })

  test("A new tenant without the tenant's name", async () => {
    await annikaAndJussi()
    const phone = await devices('annika')
    await setup().change('jussi', '10:00:00', { kind: 'tenancy.created' })
    expect(payloadsTo(phone)).toEqual([
      expect.objectContaining({
        title: 'Vuokralainen lisätty',
        body: 'Jussi · Koivupolku 7 A 4',
      }),
    ])
  })

  test("The notification follows the recipient's language", async () => {
    await env.DB.prepare(
      "UPDATE user SET locale = 'sv' WHERE id = 'annika'",
    ).run()
    await annikaAndJussi()
    const phone = await devices('annika')
    await setup().change('jussi', '10:00:00')
    expect(payloadsTo(phone)).toEqual([
      expect.objectContaining({ title: 'Registrering tillagd' }),
    ])
  })

  test('A reminder stays beside a change notification', async () => {
    await annikaAndJussi()
    const phone = await devices('annika')
    await setup().change('jussi', '10:00:00')
    const [payload] = payloadsTo(phone) as { tag: string }[]
    expect(payload.tag).not.toBe(PUSH_TAG)
  })

  test('The send is logged without personal data', async () => {
    await annikaAndJussi()
    await devices('annika', 2)
    const { change, lines } = setup()
    await change('jussi', '10:00:00')
    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'info',
        event: 'change_notifications.sent',
        propertyId: koivupolku,
        kind: 'transaction.created',
        recipients: 1,
        devices: 2,
      }),
    )
    expect(JSON.stringify(lines)).not.toMatch(/Jussi|Koivupolku|fcm/)
  })
})

describe("Grouping a person's changes into one notification", () => {
  const titles = (endpoints: readonly string[]) =>
    (
      payloadsTo(endpoints) as {
        title: string
        body: string
        renotify: boolean
      }[]
    ).map((p) => [p.title, p.body, p.renotify])

  test('Three changes in a row', async () => {
    await annikaAndJussi()
    const phone = await devices('annika')
    const { change } = setup()
    await change('jussi', '10:00:00')
    await change('jussi', '10:04:00')
    await change('jussi', '10:09:00')
    expect(titles(phone)).toEqual([
      ['Kirjaus lisätty', 'Jussi · Koivupolku 7 A 4', true],
      ['Jussi teki 2 muutosta', 'Koivupolku 7 A 4', false],
      ['Jussi teki 3 muutosta', 'Koivupolku 7 A 4', false],
    ])
  })

  test('A pause of more than 10 minutes alerts again', async () => {
    await annikaAndJussi()
    const phone = await devices('annika')
    const { change } = setup()
    await change('jussi', '10:00:00')
    await change('jussi', '10:10:01')
    expect(titles(phone)).toEqual([
      ['Kirjaus lisätty', 'Jussi · Koivupolku 7 A 4', true],
      ['Kirjaus lisätty', 'Jussi · Koivupolku 7 A 4', true],
    ])
  })

  test('A long session alerts once', async () => {
    await annikaAndJussi()
    const phone = await devices('annika')
    const { change } = setup()
    for (const minute of ['00', '05', '10', '15', '20', '25', '30']) {
      await change('jussi', `10:${minute}:00`)
    }
    const shown = titles(phone)
    expect(shown.filter(([, , alert]) => alert)).toHaveLength(1)
    expect(shown.at(-1)).toEqual([
      'Jussi teki 7 muutosta',
      'Koivupolku 7 A 4',
      false,
    ])
  })

  test('Another person has a notification of their own', async () => {
    await person('liisa')
    await sharedFlat(koivupolku, 'Koivupolku 7 A 4', [
      { userId: 'annika' },
      { userId: 'jussi' },
      { userId: 'liisa' },
    ])
    const phone = await devices('annika')
    const { change } = setup()
    await change('jussi', '10:00:00')
    await change('liisa', '10:02:00', { kind: 'rent_payment.recorded' })
    const payloads = payloadsTo(phone) as { tag: string; renotify: boolean }[]
    expect(new Set(payloads.map((p) => p.tag)).size).toBe(2)
    expect(payloads.every((p) => p.renotify)).toBe(true)
  })

  test('Another flat has a notification of its own', async () => {
    await annikaAndJussi()
    await sharedFlat('kuusikuja', 'Kuusikuja 3 B 12', [
      { userId: 'annika' },
      { userId: 'jussi' },
    ])
    const phone = await devices('annika')
    const { change } = setup()
    await change('jussi', '10:00:00')
    await change('jussi', '10:02:00', { propertyId: 'kuusikuja' })
    const payloads = payloadsTo(phone) as { tag: string; renotify: boolean }[]
    expect(new Set(payloads.map((p) => p.tag)).size).toBe(2)
    expect(payloads.every((p) => p.renotify)).toBe(true)
  })
})

describe('Limits of sending a change notification', () => {
  test("The save doesn't wait for the notifications", async () => {
    await annikaAndJussi()
    const phone = await devices('annika')
    let answer: (() => void) | undefined
    const slow: SendPush = (message) =>
      new Promise((resolve) => {
        answer = () => {
          void createCapturePushSender()(message).then(resolve)
        }
      })
    const pending: Promise<unknown>[] = []
    const { log } = createCaptureLogger()
    const notify = changeNotifier({
      db,
      log,
      push: { publicKey: '', createSend: () => slow },
      afterResponse: (promise) => pending.push(promise),
    })
    await recordedAt(koivupolku, 'jussi', at('10:00:00'))
    notify({
      propertyId: koivupolku,
      actorId: 'jussi',
      kind: 'transaction.created',
      at: at('10:00:00'),
    })
    // The notifier has returned: the save answers now, nothing is sent yet.
    expect(pending).toHaveLength(1)
    expect(payloadsTo(phone)).toEqual([])
    // The push service is asked only now, and answers when told to.
    await expect.poll(() => answer).toBeDefined()
    answer?.()
    await Promise.all(pending)
    expect(payloadsTo(phone)).toHaveLength(1)
  })

  test("A failed push doesn't fail the save", async () => {
    await annikaAndJussi()
    await devices('annika')
    const { change, lines } = setup(
      failingFor({
        [deviceEndpoint('annika')]: new PushError('unavailable', '503'),
      }),
    )
    await change('jussi', '10:00:00')
    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'warn',
        event: 'change_notifications.push_failed',
        userId: 'annika',
        failure: 'unavailable',
      }),
    )
  })

  test('a malformed or unauthorised push is an error', async () => {
    await annikaAndJussi()
    await devices('annika', 2)
    const { change, lines } = setup(
      failingFor({
        [deviceEndpoint('annika', 1)]: new PushError('rejected', '400'),
        [deviceEndpoint('annika', 2)]: new PushError('unauthorized', '403'),
      }),
    )
    await change('jussi', '10:00:00')
    expect(
      lines
        .filter((line) => line.event === 'change_notifications.push_failed')
        .map((line) => [line.level, line.failure]),
    ).toEqual([
      ['error', 'rejected'],
      ['error', 'unauthorized'],
    ])
    expect(lines.map((line) => line.event)).not.toContain(
      'change_notifications.sent',
    )
  })

  test('Ten push messages a change', async () => {
    const others = ['anna', 'bert', 'cecilia', 'daniel']
    for (const id of others) {
      await person(id)
    }
    await sharedFlat(koivupolku, 'Koivupolku 7 A 4', [
      { userId: 'jussi' },
      ...others.map((userId) => ({ userId })),
    ])
    for (const id of others) {
      await devices(id, 3)
    }
    const { change, lines } = setup()
    await change('jussi', '10:00:00')
    expect([
      ...new Set(
        capturedPushes
          .all()
          .map((p) => p.endpoint.split('/').at(-1)?.split('-')[0]),
      ),
    ]).toEqual(['anna', 'bert', 'cecilia'])
    expect(capturedPushes.all()).toHaveLength(9)
    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'warn',
        event: 'change_notifications.capped',
        propertyId: koivupolku,
        leftOver: 1,
      }),
    )
  })

  test('A gone device is deleted', async () => {
    await annikaAndJussi()
    const [phone, laptop] = await devices('annika', 2)
    const { change, lines } = setup(
      failingFor({ [laptop]: new PushError('gone', '410') }),
    )
    await change('jussi', '10:00:00')
    expect(await subscriptions()).toEqual([phone])
    expect(payloadsTo([phone])).toHaveLength(1)
    expect(lines).toContainEqual(
      expect.objectContaining({
        event: 'reminders.push_subscription_gone',
        userId: 'annika',
      }),
    )
  })

  test('a failure of the sending itself is logged, never thrown', async () => {
    await annikaAndJussi()
    await devices('annika')
    const { deps, lines } = setup()
    await sendChangeNotification(
      {
        ...deps,
        createSend: () => {
          throw new Error('VAPID_PRIVATE_KEY is not set')
        },
      },
      {
        propertyId: koivupolku,
        actorId: 'jussi',
        kind: 'transaction.created',
        at: at('10:00:00'),
      },
    )
    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'error',
        event: 'change_notifications.send_failed',
        propertyId: koivupolku,
      }),
    )
  })

  test('the message is held a day under a topic per flat and person', async () => {
    await annikaAndJussi()
    await devices('annika')
    const sent: { ttlSeconds: number; topic: string; urgency: string }[] = []
    const { change } = setup((message) => {
      sent.push(message)
      return Promise.resolve()
    })
    await change('jussi', '10:00:00')
    await change('jussi', '10:01:00')
    expect(sent).toHaveLength(2)
    expect(sent[0]).toMatchObject({
      ttlSeconds: CHANGE_PUSH_TTL_SECONDS,
      urgency: 'normal',
    })
    expect(sent[0].topic).toBe(sent[1].topic)
    expect(sent[0].topic).toMatch(/^[A-Za-z0-9_-]{1,32}$/)
  })
})
