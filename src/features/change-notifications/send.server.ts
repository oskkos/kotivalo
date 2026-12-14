// Sending a change notification (openspec: change-notifications; design.md,
// decisions 2 to 5): from the request that recorded the change, after its
// response. Two reads, at most `CHANGE_PUSH_MAX_DEVICES` messages, one
// delete of the gone devices. Never throws.
import type { ChangeKind } from '#/features/change-history/kinds'
import {
  pushSubscriptionRepository,
  type PushSubscriptionRepository,
} from '#/features/reminders/push-subscription.repository.server'
import { baseLocale, isLocale, type Locale } from '#/paraglide/runtime.js'
import type { Logger } from '#/server/log/log'
import type { RequestContext } from '#/server/platform/context.server'
import { deliverToDevices } from '#/server/push/deliver'
import type { SendPush } from '#/server/push/message'
import { changeGroup } from './group'
import { CHANGE_PUSH_MAX_DEVICES, CHANGE_PUSH_TTL_SECONDS } from './limits'
import { changePayload } from './notification'
import {
  recipientRepository,
  type RecipientDevice,
  type RecipientRepository,
} from './recipient.repository.server'
import { changeTopic } from './topic'

/** A change that was recorded in the flat's change history. */
export interface RecordedChange {
  propertyId: string
  actorId: string
  kind: ChangeKind
  at: Date
}

export interface ChangeNotificationDeps {
  recipients: RecipientRepository
  pushSubscriptions: Pick<PushSubscriptionRepository, 'deleteGone'>
  /** The push sender; may throw when the environment lacks its key. */
  createSend: () => SendPush
  log: Logger
}

/** How far back the person's changes are read to count a group. */
const GROUP_LOOKBACK_MS = 24 * 60 * 60 * 1000

/**
 * Sends the change notification to everyone else who should get it. Every
 * failure is caught and logged: nobody awaits this but `afterResponse`.
 */
export async function sendChangeNotification(
  deps: ChangeNotificationDeps,
  change: RecordedChange,
): Promise<void> {
  const { log } = deps
  const { propertyId, kind } = change
  try {
    const devices = await deps.recipients.recipients(propertyId, change.actorId)
    if (devices.length === 0) {
      return
    }
    const context = await deps.recipients.context(
      propertyId,
      change.actorId,
      new Date(change.at.getTime() - GROUP_LOOKBACK_MS),
    )
    if (!context) {
      return
    }
    const { users, leftOver } = capped(devices)
    if (leftOver > 0) {
      log.warn('change_notifications.capped', { propertyId, leftOver })
    }
    const group = changeGroup(context.times, change.at)
    const payloads = new Map<Locale, string>()
    const payloadIn = (locale: Locale) => {
      let payload = payloads.get(locale)
      if (payload === undefined) {
        payload = JSON.stringify(
          changePayload(
            {
              kind,
              actorName: context.actorName,
              address: context.streetAddress,
              group,
              propertyId,
              actorId: change.actorId,
            },
            locale,
          ),
        )
        payloads.set(locale, payload)
      }
      return payload
    }
    const topic = await changeTopic(propertyId, change.actorId)
    const sendPush = deps.createSend()
    const gone: string[] = []
    let recipients = 0
    let delivered = 0
    for (const [userId, userDevices] of users) {
      const locale = userDevices[0].locale
      const outcome = await deliverToDevices(sendPush, userDevices, {
        payload: payloadIn(isLocale(locale) ? locale : baseLocale),
        ttlSeconds: CHANGE_PUSH_TTL_SECONDS,
        topic,
        urgency: 'normal',
      })
      for (const { failure } of outcome.failures) {
        if (failure === 'rejected' || failure === 'unauthorized') {
          // A bug or a wrong key: an error raises an issue.
          log.error('change_notifications.push_failed', { userId, failure })
        } else {
          log.warn('change_notifications.push_failed', { userId, failure })
        }
      }
      if (outcome.gone.length > 0) {
        gone.push(...outcome.gone)
        log.info('reminders.push_subscription_gone', { userId })
      }
      if (outcome.delivered > 0) {
        recipients += 1
        delivered += outcome.delivered
      }
    }
    await deps.pushSubscriptions.deleteGone(gone)
    if (delivered > 0) {
      log.info('change_notifications.sent', {
        propertyId,
        kind,
        recipients,
        devices: delivered,
      })
    }
  } catch (error) {
    log.error('change_notifications.send_failed', { propertyId, kind }, error)
  }
}

/**
 * The users whose devices fit under `CHANGE_PUSH_MAX_DEVICES`, all of a
 * user's devices or none, in the order of `devices`, and how many users are
 * left over. The first user who doesn't fit ends the list, so a later user
 * with fewer devices doesn't jump the queue.
 */
function capped(devices: readonly RecipientDevice[]): {
  users: Map<string, RecipientDevice[]>
  leftOver: number
} {
  const all = new Map<string, RecipientDevice[]>()
  for (const device of devices) {
    all.set(device.userId, [...(all.get(device.userId) ?? []), device])
  }
  const users = new Map<string, RecipientDevice[]>()
  let used = 0
  for (const [userId, userDevices] of all) {
    if (used + userDevices.length > CHANGE_PUSH_MAX_DEVICES) {
      break
    }
    used += userDevices.length
    users.set(userId, userDevices)
  }
  return { users, leftOver: all.size - users.size }
}

/**
 * The notifier a feature's deps carry: it schedules the send after the
 * response and returns at once. It never throws.
 */
export function changeNotifier(
  context: Pick<RequestContext, 'db' | 'push' | 'log' | 'afterResponse'>,
): (change: RecordedChange) => void {
  return (change) => {
    context.afterResponse(
      sendChangeNotification(
        {
          recipients: recipientRepository(context.db),
          pushSubscriptions: pushSubscriptionRepository(context.db),
          createSend: () => context.push.createSend(),
          log: context.log,
        },
        change,
      ),
    )
  }
}
