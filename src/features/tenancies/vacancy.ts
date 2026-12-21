// Whether a calendar month of a flat was vacant (openspec: year-summary,
// "Checks in the year summary"; recurring-amounts, "The charges page";
// usage-charges, "The usage charges by month page"). Pure.
import { monthOf, type Month } from '#/features/recurring-amounts/periods'
import type { IsoDate } from '#/lib/dates'

/** What the rule needs of a tenancy: its dates. */
export interface TenancyDates {
  validFrom: IsoDate
  validTo: IsoDate | null
}

/** True when no tenancy ran on any day of the month. */
export function vacantMonth(
  tenancies: readonly TenancyDates[],
  month: Month,
): boolean {
  return !tenancies.some(
    (tenancy) =>
      monthOf(tenancy.validFrom) <= month &&
      (tenancy.validTo === null || monthOf(tenancy.validTo) >= month),
  )
}
