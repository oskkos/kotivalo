// Sending one message to each of a person's devices and sorting out what
// happened. Portable server code that logs nothing: each caller logs its own
// events, because what a failure is called depends on what was being sent
// (reminders, change notifications).
import {
  PushError,
  type PushFailure,
  type PushMessage,
  type PushTarget,
  type SendPush,
} from './message'

/** A device the message goes to: its row's id and the push service's target. */
export interface PushDevice extends PushTarget {
  id: string
}

export interface Delivery {
  /** Devices whose push service accepted the message. */
  delivered: number
  /** Ids of the devices the push service says no longer exist: delete them. */
  gone: string[]
  /**
   * Every other failure, in the order of the devices. Anything that isn't a
   * `PushError` counts as `unavailable`.
   */
  failures: { failure: Exclude<PushFailure, 'gone'> }[]
}

/**
 * Sends `message` to each device in turn and never throws. A failure on one
 * device doesn't stop the others.
 */
export async function deliverToDevices(
  sendPush: SendPush,
  devices: readonly PushDevice[],
  message: Omit<PushMessage, 'to'>,
): Promise<Delivery> {
  const result: Delivery = { delivered: 0, gone: [], failures: [] }
  for (const device of devices) {
    try {
      await sendPush({ ...message, to: device })
      result.delivered += 1
    } catch (error) {
      const failure = error instanceof PushError ? error.failure : 'unavailable'
      if (failure === 'gone') {
        result.gone.push(device.id)
      } else {
        result.failures.push({ failure })
      }
    }
  }
  return result
}
