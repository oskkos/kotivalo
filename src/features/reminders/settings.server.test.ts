import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { createDb } from '#/server/platform/db.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { reminderRepository } from './reminder.repository.server'
import {
  getReminderSettings,
  setReminderEmails,
  type ReminderSettingsDeps,
} from './settings.server'

const db = createDb(env.DB)
const now = new Date(Date.UTC(2027, 0, 6, 12, 0, 0))

function deps(userId = 'annika') {
  const { log, lines } = createCaptureLogger()
  const given: ReminderSettingsDeps = {
    userId,
    reminders: reminderRepository(db),
    log,
    now: () => now,
  }
  return { given, lines }
}

beforeEach(async () => {
  await emptyTables(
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
      hasCoveredFlat: false,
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
