// What the server does with what is new (openspec: whats-new): whether there
// is something for the dot, and marking the page's entries as seen.
import type { Logger } from '#/server/log/log'
import type { UserRepository } from '#/features/authentication/user.repository.server'
import { ENTRIES, type Entry } from './entries'
import { isNewer, unseenBig } from './news'

/**
 * Whether the user has an unseen big entry they can use. The plan is asked
 * for only when the unseen ones are all of Plus features, so the usual case
 * costs no query.
 */
export async function hasNews(
  seen: string | null,
  usesPlus: () => Promise<boolean>,
  entries: readonly Entry[] = ENTRIES,
): Promise<boolean> {
  const unseen = unseenBig(entries, seen)
  if (unseen === 'plus') {
    return usesPlus()
  }
  return unseen === 'everyone'
}

export interface MarkSeenDeps {
  /** The signed-in user. */
  userId: string
  /** What is stored as seen. */
  seen: string | null
  users: Pick<UserRepository, 'setWhatsNewSeen'>
  log: Logger
  now: () => Date
}

/**
 * Stores `id` as the newest entry seen, only when that moves forward: an
 * older one, or one this release doesn't know, changes nothing.
 */
export async function markSeen(
  deps: MarkSeenDeps,
  id: string,
  entries: readonly Entry[] = ENTRIES,
): Promise<void> {
  if (!isNewer(entries, id, deps.seen)) {
    return
  }
  await deps.users.setWhatsNewSeen(deps.userId, id, deps.now())
  deps.log.info('whats_new.seen', { entry: id })
}
