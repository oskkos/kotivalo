// The next review date of a tenancy's rent increase terms (openspec:
// rent-increases, "The next review date"). Pure: today is passed in.
import type { IsoDate } from '#/lib/dates'

export interface ReviewTerms {
  /** 1–12. */
  reviewMonth: number
  firstYear: number
}

/**
 * The first day of the review month in the first year that is the terms'
 * first year or later, is after `today`, and has no rent period starting on
 * it (`rentStarts`). None when the tenancy's last day (`validTo`, null while
 * it runs) is before that date.
 */
export function nextReviewDate(
  terms: ReviewTerms,
  tenancy: { validTo: IsoDate | null },
  rentStarts: readonly IsoDate[],
  today: IsoDate,
): IsoDate | undefined {
  const month = String(terms.reviewMonth).padStart(2, '0')
  let year = Math.max(terms.firstYear, Number(today.slice(0, 4)))
  // A rent period starts on a date at most once, so the search ends within
  // the number of periods and a year or two.
  for (let step = 0; step <= rentStarts.length + 2; step += 1, year += 1) {
    const date = `${String(year)}-${month}-01`
    if (tenancy.validTo !== null && date > tenancy.validTo) {
      return undefined
    }
    if (date > today && !rentStarts.includes(date)) {
      return date
    }
  }
  return undefined
}
