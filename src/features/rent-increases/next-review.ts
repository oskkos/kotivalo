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
 * first year or later, and is after both `today` and the start of the
 * tenancy's latest rent period (`rentStarts`): the rent form accepts no
 * earlier date, and the first rent starts with the tenancy. None when the
 * tenancy's last day (`validTo`, null while it runs) is before that date.
 */
export function nextReviewDate(
  terms: ReviewTerms,
  tenancy: { validTo: IsoDate | null },
  rentStarts: readonly IsoDate[],
  today: IsoDate,
): IsoDate | undefined {
  const after = rentStarts.reduce((a, b) => (a > b ? a : b), today)
  const inYear = (year: number): IsoDate =>
    `${String(year)}-${String(terms.reviewMonth).padStart(2, '0')}-01`
  const year = Math.max(terms.firstYear, Number(after.slice(0, 4)))
  const date = inYear(year) > after ? inYear(year) : inYear(year + 1)
  return tenancy.validTo !== null && date > tenancy.validTo ? undefined : date
}
