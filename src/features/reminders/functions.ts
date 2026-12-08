// Server functions for the reminder setting (openspec: reminders).
import { createServerFn } from '@tanstack/react-start'
import { getRequestContext } from '#/server/platform/context.server'
import { reminderRepository } from './reminder.repository.server'
import { reminderEmailsInput } from './schemas'
import {
  getReminderSettings as settings,
  setReminderEmails as set,
  type ReminderSettingsDeps,
} from './settings.server'

/** The signed-in user's dependencies; without a session this throws. */
async function settingsDeps(): Promise<ReminderSettingsDeps> {
  const context = getRequestContext()
  const session = await context.auth.getSession()
  if (!session) {
    throw new Error('Not signed in')
  }
  return {
    userId: session.user.id,
    reminders: reminderRepository(context.db),
    log: context.log,
    now: () => new Date(),
  }
}

/** The account page's _Ilmoitukset_ section. */
export const getReminderSettings = createServerFn({ method: 'GET' }).handler(
  async () => settings(await settingsDeps()),
)

/** Turns all of the user's email reminders on or off. */
export const setReminderEmails = createServerFn({ method: 'POST' })
  .validator(reminderEmailsInput)
  .handler(async ({ data }) => set(await settingsDeps(), data.on))
