import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { changeNotificationSettingRepository } from '#/features/change-notifications/setting.repository.server'
import { toBase64Url } from '#/lib/base64url'
import { createDb } from '#/server/platform/db.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { pushSubscriptionRepository } from './push-subscription.repository.server'
import { reminderRepository } from './reminder.repository.server'
import {
  getPushDevice,
  getReminderSettings,
  removePushSubscription,
  savePushSubscription,
  setReminderEmails,
  type ReminderSettingsDeps,
} from './settings.server'

const db = createDb(env.DB)
const now = new Date(Date.UTC(2027, 0, 6, 12, 0, 0))

function deps(userId = 'annika', at = now) {
  const { log, lines } = createCaptureLogger()
  const given: ReminderSettingsDeps = {
    userId,
    reminders: reminderRepository(db),
    pushSubscriptions: pushSubscriptionRepository(db),
    changeNotifications: changeNotificationSettingRepository(db),
    db,
    pushPublicKey: 'public-key',
    log,
    now: () => at,
  }
  return { given, lines }
}

beforeEach(async () => {
  await emptyTables(
    'push_subscriptions',
    'plus_subscriptions',
    'property_access',
    'properties',
    'user',
  )
  await addTestUser('annika')
  await addTestUser('jussi')
})

describe('Turning email reminders on and off', () => {
  test('Reminders are on for a new account', async () => {
    const { given } = deps()

    expect(await getReminderSettings(given)).toEqual({
      reminderEmails: true,
      changeNotifications: true,
      hasCoveredFlat: false,
      pushPublicKey: 'public-key',
    })
  })

  test('Turning reminders off', async () => {
    const { given, lines } = deps()

    expect(await setReminderEmails(given, false)).toEqual({
      ok: true,
      changed: true,
    })

    expect((await getReminderSettings(deps().given)).reminderEmails).toBe(false)
    expect(
      (await getReminderSettings(deps('jussi').given)).reminderEmails,
    ).toBe(true)
    expect(lines).toEqual([
      expect.objectContaining({
        level: 'info',
        event: 'reminders.setting_changed',
        enabled: false,
      }),
    ])
  })

  test('turning them on again is stored and logged', async () => {
    await setReminderEmails(deps().given, false)
    const { given, lines } = deps()

    await setReminderEmails(given, true)

    expect((await getReminderSettings(given)).reminderEmails).toBe(true)
    expect(lines).toEqual([
      expect.objectContaining({
        event: 'reminders.setting_changed',
        enabled: true,
      }),
    ])
  })

  test('the setting it already has changes and logs nothing', async () => {
    const { given, lines } = deps()

    expect(await setReminderEmails(given, true)).toEqual({
      ok: true,
      changed: false,
    })
    expect(lines).toEqual([])
  })

  test('Without a covered flat the section says reminders come with Plus', async () => {
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at) VALUES ('f1', 'Koivupolku 7 A 4', '33100', 'Tampere', 2, 485, 0, 0)",
      ),
      env.DB.prepare(
        "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES ('f1', 'annika', 'owner', 0)",
      ),
    ])
    expect((await getReminderSettings(deps().given)).hasCoveredFlat).toBe(false)

    await grantPlus('annika')
    expect((await getReminderSettings(deps().given)).hasCoveredFlat).toBe(true)
  })

  test('a member of a covered flat is not told that reminders come with Plus', async () => {
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO properties (id, street_address, postcode, city, room_count, floor_area, created_at, updated_at) VALUES ('f1', 'Koivupolku 7 A 4', '33100', 'Tampere', 2, 485, 0, 0)",
      ),
      env.DB.prepare(
        "INSERT INTO property_access (property_id, user_id, role, created_at) VALUES ('f1', 'annika', 'owner', 0), ('f1', 'jussi', 'member', 0)",
      ),
    ])
    await grantPlus('annika')

    expect(
      (await getReminderSettings(deps('jussi').given)).hasCoveredFlat,
    ).toBe(true)
  })
})

/** Keys of a browser's shape: a 65-byte point from 0x04 and a 16-byte secret. */
const keysOf = (n: number) => ({
  p256dh: toBase64Url(new Uint8Array([4, ...new Array<number>(64).fill(n)])),
  auth: toBase64Url(new Uint8Array(16).fill(n)),
})

const subscription = (n: number, host = 'fcm.googleapis.com') => ({
  endpoint: `https://${host}/fcm/send/device-${String(n)}`,
  keys: keysOf(n),
})

describe('Turning push reminders on for a device', () => {
  test('turning on stores the subscription and logs it', async () => {
    const { given, lines } = deps()

    expect(await savePushSubscription(given, subscription(1))).toEqual({
      ok: true,
    })

    expect(await getPushDevice(given, subscription(1).endpoint)).toEqual({
      on: true,
    })
    expect(lines).toEqual([
      expect.objectContaining({ event: 'reminders.push_subscribed' }),
    ])
    expect(JSON.stringify(lines)).not.toContain('fcm')
  })

  test('another device shows off, and another account’s device too', async () => {
    await savePushSubscription(deps().given, subscription(1))

    expect(await getPushDevice(deps().given, subscription(2).endpoint)).toEqual(
      { on: false },
    )
    expect(
      await getPushDevice(deps('jussi').given, subscription(1).endpoint),
    ).toEqual({ on: false })
  })

  test('turning off removes it and logs it', async () => {
    await savePushSubscription(deps().given, subscription(1))
    const { given, lines } = deps()

    await removePushSubscription(given, subscription(1).endpoint)

    expect(await getPushDevice(given, subscription(1).endpoint)).toEqual({
      on: false,
    })
    expect(lines).toEqual([
      expect.objectContaining({
        event: 'reminders.push_unsubscribed',
        reason: 'turned_off',
      }),
    ])
  })

  test('turning off another account’s device does nothing', async () => {
    await savePushSubscription(deps().given, subscription(1))
    const { given, lines } = deps('jussi')

    await removePushSubscription(given, subscription(1).endpoint)

    expect(await getPushDevice(deps().given, subscription(1).endpoint)).toEqual(
      { on: true },
    )
    expect(lines).toEqual([])
  })

  test('an endpoint of another account with other keys is refused', async () => {
    await savePushSubscription(deps().given, subscription(1))
    const { given, lines } = deps('jussi')

    expect(
      await savePushSubscription(given, {
        ...subscription(1),
        keys: keysOf(2),
      }),
    ).toEqual({ ok: false, reason: 'unexpected' })
    expect(await getPushDevice(deps().given, subscription(1).endpoint)).toEqual(
      { on: true },
    )
    expect(lines).toEqual([
      expect.objectContaining({
        level: 'warn',
        event: 'reminders.push_refused',
        reason: 'endpoint_taken',
      }),
    ])
  })

  test('the same browser moves to the account that turns it on', async () => {
    await savePushSubscription(deps().given, subscription(1))

    expect(
      await savePushSubscription(deps('jussi').given, subscription(1)),
    ).toEqual({ ok: true })
    expect(
      await getPushDevice(deps('jussi').given, subscription(1).endpoint),
    ).toEqual({ on: true })
  })

  test('A sixth device replaces the oldest', async () => {
    for (let n = 1; n <= 6; n += 1) {
      const at = new Date(Date.UTC(2027, 0, n))
      await savePushSubscription(deps('annika', at).given, subscription(n))
    }

    const on = await Promise.all(
      [1, 2, 3, 4, 5, 6].map(
        async (n) =>
          (await getPushDevice(deps().given, subscription(n).endpoint)).on,
      ),
    )

    expect(on).toEqual([false, true, true, true, true, true])
  })
})

describe('Push subscriptions only to known push services', () => {
  test('A subscription to another address is refused', async () => {
    const { given, lines } = deps()

    expect(
      await savePushSubscription(given, {
        endpoint: 'https://attacker.example/push',
        keys: subscription(1).keys,
      }),
    ).toEqual({ ok: false, reason: 'push_service_unknown' })

    expect(await getPushDevice(given, 'https://attacker.example/push')).toEqual(
      { on: false },
    )
    expect(lines).toEqual([
      expect.objectContaining({
        level: 'warn',
        event: 'reminders.push_refused',
      }),
    ])
  })

  test('A subscription with malformed keys is refused', async () => {
    const malformed = [
      { p256dh: 'AAAA', auth: 'AAAA' },
      { p256dh: keysOf(1).p256dh, auth: 'AAAA' },
      // 65 bytes, but not an uncompressed point.
      { p256dh: toBase64Url(new Uint8Array(65).fill(2)), auth: keysOf(1).auth },
    ]
    for (const [n, keys] of malformed.entries()) {
      const { given, lines } = deps()
      const { endpoint } = subscription(n + 1)

      expect(await savePushSubscription(given, { endpoint, keys })).toEqual({
        ok: false,
        reason: 'unexpected',
      })
      expect(await getPushDevice(given, endpoint)).toEqual({ on: false })
      expect(lines).toEqual([
        expect.objectContaining({
          level: 'warn',
          event: 'reminders.push_refused',
          reason: 'keys_malformed',
        }),
      ])
    }
  })

  test('A subscription to a known push service is stored', async () => {
    const { given } = deps()

    expect(await savePushSubscription(given, subscription(1))).toEqual({
      ok: true,
    })
    expect(await getPushDevice(given, subscription(1).endpoint)).toEqual({
      on: true,
    })
  })
})
