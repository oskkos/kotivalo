// The user's reminder setting (openspec: reminders, "Turning email reminders
// on and off"), with its dependencies passed in so Workers tests can drive it.
import type { Logger } from '#/server/log/log'
import type { ReminderRepository } from './reminder.repository.server'

export interface ReminderSettingsDeps {
  /** The signed-in user. */
  userId: string
  reminders: ReminderRepository
  log: Logger
  now: () => Date
}

/** What the account page's _Ilmoitukset_ section shows. */
export interface ReminderSettings {
  /** The switch _Muistutukset sähköpostiin_. */
  reminderEmails: boolean
  /** Some flat of the user's is covered by Plus; if not, the section says reminders come with Plus. */
  hasCoveredFlat: boolean
}

export async function getReminderSettings(
  deps: ReminderSettingsDeps,
): Promise<ReminderSettings> {
  const [reminderEmails, hasCoveredFlat] = await Promise.all([
    deps.reminders.reminderEmailsOf(deps.userId),
    deps.reminders.hasCoveredFlat(deps.userId),
  ])
  return { reminderEmails, hasCoveredFlat }
}

/**
 * Stores the switch on the account. Setting what it already is changes and
 * logs nothing.
 */
export async function setReminderEmails(
  deps: ReminderSettingsDeps,
  on: boolean,
): Promise<{ ok: true; changed: boolean }> {
  if ((await deps.reminders.reminderEmailsOf(deps.userId)) === on) {
    return { ok: true, changed: false }
  }
  await deps.reminders.setReminderEmails(deps.userId, on, deps.now())
  deps.log.info('reminders.setting_changed', { enabled: on })
  return { ok: true, changed: true }
}
