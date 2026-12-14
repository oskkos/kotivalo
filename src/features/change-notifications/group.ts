// Grouping a person's changes on a flat into one notification (openspec:
// change-notifications, "Grouping a person's changes into one
// notification"). Pure: the sender reads the times and sends what this says.
import { CHANGE_GROUP_GAP_MS, CHANGE_GROUP_READ } from './limits'

export interface ChangeGroup {
  /** Whether this change alerts the recipient: the first of a session. */
  alert: boolean
  /** The person's changes on the flat since the last one that alerted. */
  count: number
}

/**
 * The group a change made at `now` belongs to, from the times of the
 * person's changes on the flat, newest first, this change's own row
 * included. It walks back from `now` while each gap is at most
 * `CHANGE_GROUP_GAP_MS`.
 */
export function changeGroup(times: readonly Date[], now: Date): ChangeGroup {
  let previous = now.getTime()
  let count = 0
  for (const time of times) {
    if (count >= CHANGE_GROUP_READ) {
      break
    }
    const at = time.getTime()
    if (previous - at > CHANGE_GROUP_GAP_MS) {
      break
    }
    count += 1
    previous = at
  }
  // This change's own row may be missing (a concurrent cleanup); it still counts.
  count = Math.max(count, 1)
  return { alert: count === 1, count }
}
