// Whether this browser gets the account's notifications (openspec:
// reminders, "Turning push reminders on for a device"): what it allows, and
// whether its subscription is stored. Browser only.
import { currentSubscription, pushSupport, type PushSupport } from '#/lib/push'
import { getPushDevice } from './functions'

export type PushDevice = Exclude<PushSupport, 'available'> | 'off' | 'on'

export async function readPushDevice(): Promise<PushDevice> {
  const support = await pushSupport()
  if (support !== 'available') {
    return support
  }
  const subscription = await currentSubscription()
  if (subscription === undefined) {
    return 'off'
  }
  const stored = await getPushDevice({
    data: { endpoint: subscription.endpoint },
  })
  return stored.on ? 'on' : 'off'
}
