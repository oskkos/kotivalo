// The change notification (openspec: change-notifications, "The change
// notification"). Pure: it takes only the change's kind, the actor's display
// name and the flat's street address, so no amount or tenant name can reach
// a lock screen.
import { personName } from '#/lib/person-name'
import { m } from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'
import type { ChangeKind } from '#/features/change-history/kinds'
import { changeText } from '#/features/change-history/texts'
import type { ChangeGroup } from './group'

/** What the service worker shows (public/sw.js). */
export interface ChangePayload {
  title: string
  body: string
  /** Opened on a click: the flat's change history page. */
  path: string
  /** One notification per flat and person: a newer one replaces it. */
  tag: string
  /** Whether replacing the earlier notification alerts again. */
  renotify: boolean
}

export interface ChangeNotice {
  kind: ChangeKind
  /** The actor's display name; `null` for a deleted account. */
  actorName: string | null
  /** The flat's street address. */
  address: string
  group: ChangeGroup
  propertyId: string
  actorId: string
}

export const changeTag = (propertyId: string, actorId: string) =>
  `change:${propertyId}:${actorId}`

export const changePath = (propertyId: string) =>
  `/properties/${propertyId}/changes`

export function changePayload(
  notice: ChangeNotice,
  locale: Locale,
): ChangePayload {
  const name = personName(notice.actorName, { locale })
  const { group } = notice
  return {
    ...(group.alert
      ? {
          title: changeText[notice.kind]({ locale }),
          body: `${name} · ${notice.address}`,
        }
      : {
          title: m.change_push_count({ name, count: group.count }, { locale }),
          body: notice.address,
        }),
    path: changePath(notice.propertyId),
    tag: changeTag(notice.propertyId, notice.actorId),
    renotify: group.alert,
  }
}
