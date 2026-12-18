// Which months the download dialog starts from (openspec: rent-invoices,
// "Downloading a month's rent invoice", "Downloading a payment schedule").
// Pure.
import type { IsoDate } from '#/lib/dates'
import type { FieldReason } from '#/lib/reasons'

/** The most months a payment schedule covers. */
export const MAX_SCHEDULE_MONTHS = 12

interface OfferedMonth {
  month: string
  dueDate: IsoDate
}

/** The first month whose due date is today or later, else the last one offered. */
export function defaultMonth(
  months: readonly OfferedMonth[],
  today: IsoDate,
): string | undefined {
  return (months.find((offered) => offered.dueDate >= today) ?? months.at(-1))
    ?.month
}

/**
 * The default schedule period: the default month and the eleven after it,
 * cut at the last month offered.
 */
export function defaultPeriod(
  months: readonly OfferedMonth[],
  today: IsoDate,
): { from: string; to: string } | undefined {
  const from = defaultMonth(months, today)
  if (from === undefined) {
    return undefined
  }
  const index = months.findIndex((offered) => offered.month === from)
  const last = months.at(
    Math.min(index + MAX_SCHEDULE_MONTHS - 1, months.length - 1),
  )
  return { from, to: last?.month ?? from }
}

/** Months from `YYYY-MM` to `YYYY-MM`, both counted. */
function monthsBetween(from: string, to: string): number {
  const index = (month: string) =>
    Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7))
  return index(to) - index(from) + 1
}

/**
 * A last month before the first is refused (months are `YYYY-MM`, so they
 * compare as text), and so is a period longer than `MAX_SCHEDULE_MONTHS`.
 */
export function periodProblem(
  from: string,
  to: string,
): FieldReason | undefined {
  if (to < from) {
    return 'rent_invoice_period_reversed'
  }
  return monthsBetween(from, to) > MAX_SCHEDULE_MONTHS
    ? 'rent_invoice_period_too_long'
    : undefined
}
