// When a month's cost-of-living index figure is published (openspec:
// rent-increases, "Cost-of-living index figures"): on the 14th of the next
// month. Pure: no clock, no database.
import type { IsoDate } from '#/lib/dates'

/** The day of the month on which the previous month's figure comes out. */
export const PUBLICATION_DAY = 14

/**
 * The latest month whose figure should be published on `today` (a date in
 * Finland), as the month's first day: last month from the 14th, the month
 * before last until then.
 */
export function latestPublishedMonth(today: IsoDate): IsoDate {
  const year = Number(today.slice(0, 4))
  const month = Number(today.slice(5, 7))
  const day = Number(today.slice(8, 10))
  // Months counted from year 0, so that January steps back into December.
  const index = year * 12 + (month - 1) - (day >= PUBLICATION_DAY ? 1 : 2)
  const y = Math.floor(index / 12)
  const m = (index % 12) + 1
  return `${String(y)}-${String(m).padStart(2, '0')}-01`
}
