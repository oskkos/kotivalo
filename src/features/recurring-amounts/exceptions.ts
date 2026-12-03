// The rules a one-off month must meet, for a tenancy's rent and a flat's
// charges alike (openspec: tenancies "A one-off rent for a month",
// recurring-amounts "A one-off charge for a month"). Pure.
import type { FieldReason } from '#/lib/reasons'

export type MonthExceptionProblem = Extract<
  FieldReason,
  'month_exception_no_amount' | 'month_exception_same_amount'
>

/**
 * The first rule a one-off amount breaks, or undefined. `periodsAmount` is
 * the periods' amount in the month, undefined when they give it none: that
 * month can't have a one-off amount, and an amount equal to the periods' is
 * not a one-off.
 */
export function checkMonthException(
  periodsAmount: number | undefined,
  amount: number,
): MonthExceptionProblem | undefined {
  if (periodsAmount === undefined) {
    return 'month_exception_no_amount'
  }
  return periodsAmount === amount ? 'month_exception_same_amount' : undefined
}
