// The user's reminder settings (openspec: reminders, "Turning email reminders
// on and off" and "Turning push reminders on for a device"), with their
// dependencies passed in so Workers tests can drive them.
import type { Logger } from '#/server/log/log'
import { atomically, type Db } from '#/server/platform/db.server'
import { pushServiceOf } from '#/server/push/services'
import type { PushSubscriptionRepository } from './push-subscription.repository.server'
import type { ReminderRepository } from './reminder.repository.server'
import type { PushSubscriptionInput } from './schemas'

export interface ReminderSettingsDeps {
  /** The signed-in user. */
  userId: string
  reminders: ReminderRepository
  pushSubscriptions: PushSubscriptionRepository
  db: Db
  /** The VAPID public key the browser subscribes with. */
  pushPublicKey: string
  log: Logger
  now: () => Date
}

/** What the account page's _Ilmoitukset_ section shows. */
export interface ReminderSettings {
  /** The switch _Muistutukset sähköpostiin_. */
  reminderEmails: boolean
  /** Some flat of the user's is covered by Plus; if not, the section says reminders come with Plus. */
  hasCoveredFlat: boolean
  /** The VAPID public key for `PushManager.subscribe` (base64url). */
  pushPublicKey: string
}

export async function getReminderSettings(
  deps: ReminderSettingsDeps,
): Promise<ReminderSettings> {
  const [reminderEmails, hasCoveredFlat] = await Promise.all([
    deps.reminders.reminderEmailsOf(deps.userId),
    deps.reminders.hasCoveredFlat(deps.userId),
  ])
  return { reminderEmails, hasCoveredFlat, pushPublicKey: deps.pushPublicKey }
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

/**
 * Whether this browser's subscription is stored for the signed-in user: the
 * device switch's state. A subscription of another account shows off.
 */
export async function getPushDevice(
  deps: ReminderSettingsDeps,
  endpoint: string,
): Promise<{ on: boolean }> {
  return {
    on: (await deps.pushSubscriptions.ownerOf(endpoint)) === deps.userId,
  }
}

/**
 * Stores this browser's subscription for the user, moving it from another
 * account and dropping the user's oldest beyond five. Only a known push
 * service is accepted, so the run never requests an address a user chose.
 */
export async function savePushSubscription(
  deps: ReminderSettingsDeps,
  subscription: PushSubscriptionInput,
): Promise<{ ok: true } | { ok: false; reason: 'push_service_unknown' }> {
  if (pushServiceOf(subscription.endpoint) === undefined) {
    deps.log.warn('reminders.push_refused', { reason: 'push_service_unknown' })
    return { ok: false, reason: 'push_service_unknown' }
  }
  await atomically(
    deps.db,
    deps.pushSubscriptions.saveStatements(
      deps.userId,
      {
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
      },
      deps.now(),
    ),
  )
  deps.log.info('reminders.push_subscribed', {})
  return { ok: true }
}

/** Removes this browser's subscription of the user's; nothing if it isn't theirs. */
export async function removePushSubscription(
  deps: ReminderSettingsDeps,
  endpoint: string,
): Promise<{ ok: true }> {
  if (await deps.pushSubscriptions.remove(deps.userId, endpoint)) {
    deps.log.info('reminders.push_unsubscribed', { reason: 'turned_off' })
  }
  return { ok: true }
}
