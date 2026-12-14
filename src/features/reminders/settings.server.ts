// The user's reminder settings (openspec: reminders, "Turning email reminders
// on and off" and "Turning push reminders on for a device"), with their
// dependencies passed in so Workers tests can drive them.
import type { ChangeNotificationSettingRepository } from '#/features/change-notifications/setting.repository.server'
import type { Logger } from '#/server/log/log'
import { atomicBatch, type Db } from '#/server/platform/db.server'
import { wellFormedKeys } from '#/server/push/encrypt'
import { pushServiceOf } from '#/server/push/services'
import type { PushSubscriptionRepository } from './push-subscription.repository.server'
import type { ReminderRepository } from './reminder.repository.server'
import type { PushSubscriptionInput } from './schemas'

export interface ReminderSettingsDeps {
  /** The signed-in user. */
  userId: string
  reminders: ReminderRepository
  pushSubscriptions: PushSubscriptionRepository
  /** The change notifications switch, shown in the same section. */
  changeNotifications: ChangeNotificationSettingRepository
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
  /** The switch _Ilmoita, kun joku muu muuttaa asunnon tietoja_ (openspec: change-notifications). */
  changeNotifications: boolean
  /** Some flat of the user's is covered by Plus; if not, the section says reminders come with Plus. */
  hasCoveredFlat: boolean
  /** The VAPID public key for `PushManager.subscribe` (base64url). */
  pushPublicKey: string
}

export async function getReminderSettings(
  deps: ReminderSettingsDeps,
): Promise<ReminderSettings> {
  const [reminderEmails, changeNotifications, hasCoveredFlat] =
    await Promise.all([
      deps.reminders.reminderEmailsOf(deps.userId),
      deps.changeNotifications.of(deps.userId),
      deps.reminders.hasCoveredFlat(deps.userId),
    ])
  return {
    reminderEmails,
    changeNotifications,
    hasCoveredFlat,
    pushPublicKey: deps.pushPublicKey,
  }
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
 * account when the keys prove it is the same browser, and dropping the
 * user's oldest beyond five. Only a known push
 * service is accepted, so the run never requests an address a user chose,
 * and only keys of a browser's shape, so a device never fails every run.
 */
export async function savePushSubscription(
  deps: ReminderSettingsDeps,
  subscription: PushSubscriptionInput,
): Promise<
  { ok: true } | { ok: false; reason: 'push_service_unknown' | 'unexpected' }
> {
  if (pushServiceOf(subscription.endpoint) === undefined) {
    deps.log.warn('reminders.push_refused', { reason: 'push_service_unknown' })
    return { ok: false, reason: 'push_service_unknown' }
  }
  if (!wellFormedKeys(subscription.keys)) {
    deps.log.warn('reminders.push_refused', { reason: 'keys_malformed' })
    return { ok: false, reason: 'unexpected' }
  }
  const statements = deps.pushSubscriptions.saveStatements(
    deps.userId,
    {
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
    },
    deps.now(),
  )
  const outcome = await atomicBatch(deps.db, statements)
  if (!outcome.applied(statements[0])) {
    // Another account's endpoint with other keys: not this browser's.
    deps.log.warn('reminders.push_refused', { reason: 'endpoint_taken' })
    return { ok: false, reason: 'unexpected' }
  }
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
