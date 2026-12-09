// What the flat details page and the change history page read (openspec:
// change-history): a flat's changes of the last 90 days, only while Plus
// covers it and only for someone with access to it.
import type { SharingRepository } from '#/features/sharing/sharing.repository.server'
import { historySince } from '#/lib/change-history'
import type { ChangeCursor, ChangeRepository } from './change.repository.server'
import { changeView, type ChangeView } from './view'

/** How many changes a page of the history lists. */
export const HISTORY_PAGE_SIZE = 50

export interface ChangeHistoryDeps {
  /** The signed-in user. */
  userId: string
  sharing: SharingRepository
  changes: ChangeRepository
  now: () => Date
}

export interface ChangeHistoryPage {
  ok: true
  changes: ChangeView[]
  /** Where the next page starts, or `null` when this is the last. */
  next: { createdAt: number; id: string } | null
}

const notFound = { ok: false, reason: 'property_not_found' } as const

/**
 * A page of the history, newest first. Someone without access, or a flat
 * Plus doesn't cover, gets "not found": the history isn't there for them.
 */
export async function getChangeHistory(
  deps: ChangeHistoryDeps,
  propertyId: string,
  before?: { createdAt: number; id: string },
): Promise<ChangeHistoryPage | typeof notFound> {
  const [role, covered] = await Promise.all([
    deps.sharing.roleOf(deps.userId, propertyId),
    deps.changes.covered(propertyId),
  ])
  if (!role || !covered) {
    return notFound
  }
  const cursor: ChangeCursor | undefined = before && {
    createdAt: new Date(before.createdAt),
    id: before.id,
  }
  // One more than the page, to know whether there is a next one.
  const rows = await deps.changes.latest(propertyId, {
    limit: HISTORY_PAGE_SIZE + 1,
    since: historySince(deps.now()),
    ...(cursor ? { before: cursor } : {}),
  })
  const page = rows.slice(0, HISTORY_PAGE_SIZE)
  const last = page.at(-1)
  return {
    ok: true,
    changes: page.map((row) => changeView(row, deps.userId)),
    next:
      rows.length > HISTORY_PAGE_SIZE && last
        ? { createdAt: last.createdAt.getTime(), id: last.id }
        : null,
  }
}
