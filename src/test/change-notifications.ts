// Change notifiers for tests that build a feature's deps (openspec:
// change-notifications): `recordChange` requires one.
import type {
  ChangeNotifier,
  RecordedChange,
} from '#/features/change-history/record.server'

/** For tests that aren't about change notifications. */
export const ignoreChangeNotifications: ChangeNotifier = () => undefined

/** A notifier that keeps the changes it is told of, oldest first. */
export function collectChangeNotifications(): {
  notify: ChangeNotifier
  notified: RecordedChange[]
} {
  const notified: RecordedChange[] = []
  return {
    notified,
    notify: (change) => {
      notified.push(change)
    },
  }
}
