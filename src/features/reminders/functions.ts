// Server functions for the reminder settings (openspec: reminders).
import { createServerFn } from '@tanstack/react-start'
import { changeNotificationSettingRepository } from '#/features/change-notifications/setting.repository.server'
import { getRequestContext } from '#/server/platform/context.server'
import { pushSubscriptionRepository } from './push-subscription.repository.server'
import { reminderRepository } from './reminder.repository.server'
import {
  pushEndpointInput,
  pushSubscriptionInput,
  reminderEmailsInput,
} from './schemas'
import {
  getPushDevice as pushDevice,
  getReminderSettings as settings,
  removePushSubscription as removePush,
  savePushSubscription as savePush,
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
    pushSubscriptions: pushSubscriptionRepository(context.db),
    changeNotifications: changeNotificationSettingRepository(context.db),
    db: context.db,
    pushPublicKey: context.push.publicKey,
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

/** Whether this browser has push reminders on for the signed-in user. */
export const getPushDevice = createServerFn({ method: 'POST' })
  .validator(pushEndpointInput)
  .handler(async ({ data }) => pushDevice(await settingsDeps(), data.endpoint))

/** Turns push reminders on for this browser. */
export const savePushSubscription = createServerFn({ method: 'POST' })
  .validator(pushSubscriptionInput)
  .handler(async ({ data }) => savePush(await settingsDeps(), data))

/** Turns push reminders off for this browser. */
export const removePushSubscription = createServerFn({ method: 'POST' })
  .validator(pushEndpointInput)
  .handler(async ({ data }) => removePush(await settingsDeps(), data.endpoint))
