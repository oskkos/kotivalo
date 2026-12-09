// The reminder notification (openspec: reminders, "The reminder
// notification"): one a user a run, in the account's language. Pure: the run
// sends what this builds. It takes only each reminder's kind, the flat's
// address, whether it is a repeat and its page, so no tenant name or amount
// can reach a lock screen.
import { m } from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'
import type { ReminderKind } from '#/server/db/schema'

/** What a notification may show of one reminder. */
export interface PushItem {
  kind: ReminderKind
  address: string
  repeat: boolean
  /** The page it is handled on (`reminderPath`). */
  path: string
}

/** What the service worker shows (public/sw.js). */
export interface PushPayload {
  title: string
  body: string
  /** Opened on a click: the first reminder's page. */
  path: string
  /** A new notification replaces the previous one on the device. */
  tag: string
}

/** Reminder lines shown before "+N more". */
export const PUSH_MAX_LINES = 4

export const PUSH_TAG = 'kotivalo-reminders'

function kindText(kind: ReminderKind, locale: Locale): string {
  const options = { locale }
  switch (kind) {
    case 'rent_late':
      return m.reminder_push_rent_late({}, options)
    case 'tenancy_ending':
      return m.reminder_push_tenancy_ending({}, options)
    case 'deposit_return':
      return m.reminder_push_deposit_return({}, options)
    case 'tax_season':
      return m.reminder_push_tax_season({}, options)
  }
}

function titleOf(item: PushItem, locale: Locale): string {
  const text = kindText(item.kind, locale)
  return item.repeat ? m.reminder_push_repeat({ text }, { locale }) : text
}

/** The notification of a user's reminders, which must not be empty. */
export function pushPayload(
  items: readonly [PushItem, ...PushItem[]],
  locale: Locale,
): PushPayload {
  const [first] = items
  if (items.length === 1) {
    return {
      title: titleOf(first, locale),
      body: first.address,
      path: first.path,
      tag: PUSH_TAG,
    }
  }
  const lines = items
    .slice(0, PUSH_MAX_LINES)
    .map((item) => `${titleOf(item, locale)} · ${item.address}`)
  const more = items.length - PUSH_MAX_LINES
  if (more > 0) {
    lines.push(m.reminder_push_more({ count: more }, { locale }))
  }
  return {
    title: m.reminder_push_count({ count: items.length }, { locale }),
    body: lines.join('\n'),
    path: first.path,
    tag: PUSH_TAG,
  }
}
