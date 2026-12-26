// How the statistics page names a month, a range of months and a bar.
import { formatMonth, formatMonthRange } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import type { Bar, ViewMode } from './figures'

export const monthLabel = (month: string) =>
  formatMonth(Number(month.slice(0, 4)), Number(month.slice(5, 7)))

export const rangeLabel = (range: { from: string; to: string }) =>
  formatMonthRange(range.from, range.to)

/** A bar's name in a table: its month, its year, or a year with its months named. */
export function barHeading(bar: Bar, mode: ViewMode): string {
  if (mode === 'month') {
    return monthLabel(bar.key)
  }
  return bar.partial
    ? m.statistics_partial_year({ year: bar.key, months: rangeLabel(bar) })
    : bar.key
}
