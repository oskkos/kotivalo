import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { pushSubscriptionRepository } from '#/features/reminders/push-subscription.repository.server'
import { reminderRepository } from '#/features/reminders/reminder.repository.server'
import { getReminderSettings } from '#/features/reminders/settings.server'
import { createDb } from '#/server/platform/db.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { addTestUser, emptyTables } from '#/test/users.server'
import { setChangeNotifications } from './settings.server'
import { changeNotificationSettingRepository } from './setting.repository.server'

const db = createDb(env.DB)
const now = new Date(Date.UTC(2027, 0, 6, 12, 0, 0))

function deps(userId = 'annika') {
  const { log, lines } = createCaptureLogger()
  const setting = changeNotificationSettingRepository(db)
  return {
    lines,
    given: { userId, setting, log, now: () => now },
    /** What the account page reads. */
    shown: async () =>
      (
        await getReminderSettings({
          userId,
          reminders: reminderRepository(db),
          pushSubscriptions: pushSubscriptionRepository(db),
          changeNotifications: setting,
          db,
          pushPublicKey: 'public-key',
          log,
          now: () => now,
        })
      ).changeNotifications,
  }
}

beforeEach(async () => {
  await emptyTables('push_subscriptions', 'user')
  await addTestUser('annika')
  await addTestUser('jussi')
})

describe('Turning change notifications on and off', () => {
  test('Change notifications are on for a new account', async () => {
    expect(await deps().shown()).toBe(true)
  })

  test('Turning change notifications off', async () => {
    const { given, lines, shown } = deps()

    expect(await setChangeNotifications(given, false)).toEqual({
      ok: true,
      changed: true,
    })

    expect(await shown()).toBe(false)
    expect(await deps('jussi').shown()).toBe(true)
    expect(lines).toEqual([
      expect.objectContaining({
        level: 'info',
        event: 'change_notifications.setting_changed',
        enabled: false,
      }),
    ])
  })

  test('An account made before the switch has it on', async () => {
    // A row written without the column, as every account was before it.
    await env.DB.prepare(
      "INSERT INTO user (id, name, email, email_verified, locale, created_at, updated_at) VALUES ('pekka', 'Pekka', 'pekka@example.com', 1, 'fi', 0, 0)",
    ).run()

    expect(await deps('pekka').shown()).toBe(true)
  })

  test('setting what it already is changes and logs nothing', async () => {
    const { given, lines } = deps()

    expect(await setChangeNotifications(given, true)).toEqual({
      ok: true,
      changed: false,
    })
    expect(lines).toEqual([])
  })

  test('turning it back on', async () => {
    const { given, shown } = deps()
    await setChangeNotifications(given, false)
    await setChangeNotifications(given, true)
    expect(await shown()).toBe(true)
  })
})
