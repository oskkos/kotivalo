// What of the entries the user hasn't seen (openspec: whats-new, "The dot for
// what is new"). The list is newest first, and what is seen is the id of the
// newest entry seen, so the unseen ones are those above it.
import type { Entry } from './entries'

/**
 * The entries newer than the seen one. All of them when nothing is seen, or
 * when the seen entry is no longer in the list.
 */
function unseen<T extends Entry>(
  entries: readonly T[],
  seen: string | null,
): readonly T[] {
  const index = entries.findIndex((entry) => entry.id === seen)
  return index === -1 ? entries : entries.slice(0, index)
}

/**
 * Whom an unseen big entry is for: `everyone` when there is one anyone can
 * use, `plus` when they are all of Plus features, `none` without any.
 * Improvements don't count.
 */
export function unseenBig(
  entries: readonly Entry[],
  seen: string | null,
): 'everyone' | 'plus' | 'none' {
  const big = unseen(entries, seen).filter((entry) => entry.size === 'big')
  if (big.length === 0) {
    return 'none'
  }
  return big.some((entry) => !entry.plus) ? 'everyone' : 'plus'
}

/**
 * Whether marking `id` as seen moves forward from `seen`. An id that isn't in
 * the list never does.
 */
export function isNewer(
  entries: readonly Entry[],
  id: string,
  seen: string | null,
): boolean {
  return unseen(entries, seen).some((entry) => entry.id === id)
}

export interface Month<T extends Entry> {
  /** `YYYY-MM`. */
  month: string
  big: Extract<T, { size: 'big' }>[]
  improvements: Extract<T, { size: 'improvement' }>[]
}

/** The entries under their months, in the list's order. */
export function byMonth<T extends Entry>(entries: readonly T[]): Month<T>[] {
  const months: Month<T>[] = []
  for (const entry of entries) {
    let month = months.at(-1)
    if (month?.month !== entry.month) {
      month = { month: entry.month, big: [], improvements: [] }
      months.push(month)
    }
    if (entry.size === 'big') {
      month.big.push(entry as Extract<T, { size: 'big' }>)
    } else {
      month.improvements.push(entry as Extract<T, { size: 'improvement' }>)
    }
  }
  return months
}
