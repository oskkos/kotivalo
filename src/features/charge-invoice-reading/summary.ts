// The summary on the card (openspec: add-paper-summary, "The summary on the
// card"). Pure.
import type { StoredDate } from './stored-reading'

/**
 * The dates by day, those without a time first, then by time; the same
 * moment keeps the reading's order.
 */
export function orderDates(dates: readonly StoredDate[]): StoredDate[] {
  return dates
    .map((date, index) => ({ date, index }))
    .sort(
      (a, b) =>
        a.date.date.localeCompare(b.date.date) ||
        (a.date.time ?? '').localeCompare(b.date.time ?? '') ||
        a.index - b.index,
    )
    .map(({ date }) => date)
}
