// The change notifications switch (openspec: change-notifications, "Turning
// change notifications on and off"), with its dependencies passed in so
// Workers tests can drive it. The account page reads it with the reminder
// settings (`getReminderSettings`).
import type { Logger } from '#/server/log/log'
import type { ChangeNotificationSettingRepository } from './setting.repository.server'

export interface ChangeNotificationSettingDeps {
  /** The signed-in user. */
  userId: string
  setting: ChangeNotificationSettingRepository
  log: Logger
  now: () => Date
}

/**
 * Stores the switch on the account. Setting what it already is changes and
 * logs nothing.
 */
export async function setChangeNotifications(
  deps: ChangeNotificationSettingDeps,
  on: boolean,
): Promise<{ ok: true; changed: boolean }> {
  if ((await deps.setting.of(deps.userId)) === on) {
    return { ok: true, changed: false }
  }
  await deps.setting.set(deps.userId, on, deps.now())
  deps.log.info('change_notifications.setting_changed', { enabled: on })
  return { ok: true, changed: true }
}
