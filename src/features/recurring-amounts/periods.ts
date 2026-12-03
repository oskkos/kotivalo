// Rent, charges and the financing charge treatment as monthly periods
// (openspec: recurring-amounts). Pure functions: no database access. Every
// period starts on the first of a month, and a month's value is the one in
// effect on its first day, so the month is the only unit: no proration.
import type { IsoDate } from '#/lib/dates'

/** One period of a value: an amount in cents, or a treatment. */
export interface Period<T> {
  validFrom: IsoDate
  /** Null for the current, open-ended period. */
  validTo: IsoDate | null
  value: T
}

/** A calendar month as `YYYY-MM`. */
export type Month = string

/**
 * A one-off amount for one month, replacing the periods' amount for it
 * (openspec: tenancies "A one-off rent for a month", recurring-amounts "A
 * one-off charge for a month").
 */
export interface MonthException {
  id: string
  month: Month
  /** The month's amount in cents. */
  amount: number
  note: string | null
}

/** A tenancy's one-off rent months by tenancy id, oldest first. */
export type ExceptionsByTenancy = Partial<
  Record<string, readonly MonthException[]>
>

export const monthOf = (date: IsoDate): Month => date.slice(0, 7)

const firstDay = (month: Month): IsoDate => `${month}-01`

/** The month after `month`: `2025-12` → `2026-01`. */
export function nextMonth(month: Month): Month {
  const [year, m] = month.split('-').map(Number) as [number, number]
  return m === 12
    ? `${String(year + 1)}-01`
    : `${String(year)}-${String(m + 1).padStart(2, '0')}`
}

export type AmountDateProblem =
  | 'amount_date_not_month_start'
  | 'amount_date_before_ownership'
  | 'amount_date_too_early'

/**
 * A new amount or treatment starts on the first of a month, not before the
 * month the flat's ownership starts in, and not before the latest period's
 * start. On that start itself it corrects the latest period.
 */
export function validateAmountDate(
  from: IsoDate,
  limits: { ownershipStart: IsoDate; latestStart: IsoDate | undefined },
): AmountDateProblem | undefined {
  if (!from.endsWith('-01')) {
    return 'amount_date_not_month_start'
  }
  if (monthOf(from) < monthOf(limits.ownershipStart)) {
    return 'amount_date_before_ownership'
  }
  if (limits.latestStart !== undefined && from < limits.latestStart) {
    return 'amount_date_too_early'
  }
  return undefined
}

/** The period containing a date, if any. */
export function periodOn<T>(
  periods: readonly Period<T>[],
  date: IsoDate,
): Period<T> | undefined {
  return periods.find(
    (p) => p.validFrom <= date && (p.validTo === null || date <= p.validTo),
  )
}

/** A month's value: the one in effect on its first day. */
export function valueInMonth<T>(
  periods: readonly Period<T>[],
  month: Month,
): T | undefined {
  return periodOn(periods, firstDay(month))?.value
}

/** What a month's amount is when a one-off month replaced the periods'. */
export interface OneOff {
  /** The periods' amount for the month. */
  usual: number
  note: string | null
}

/**
 * A month's amount: the one-off amount when the month has one, otherwise the
 * periods' (openspec: "A one-off amount replaces the periods' amount for its
 * month"). Undefined when the periods give the month no amount: a one-off
 * month there is ignored, so the function stays total.
 */
export function amountInMonth(
  periods: readonly Period<number>[],
  exceptions: readonly MonthException[],
  month: Month,
): { cents: number; oneOff?: OneOff } | undefined {
  const usual = valueInMonth(periods, month)
  if (usual === undefined) {
    return undefined
  }
  const exception = exceptions.find((e) => e.month === month)
  return exception === undefined
    ? { cents: usual }
    : { cents: exception.amount, oneOff: { usual, note: exception.note } }
}

/** Each month's amount of a year, January first; undefined when unset. */
export function monthlyAmounts(
  periods: readonly Period<number>[],
  year: number,
): (number | undefined)[] {
  return Array.from({ length: 12 }, (_, i) =>
    valueInMonth(periods, `${String(year)}-${String(i + 1).padStart(2, '0')}`),
  )
}

/** What the page shows: the period in effect today and the next one. */
export function currentAndUpcoming<T>(
  periods: readonly Period<T>[],
  today: IsoDate,
): { current: Period<T> | undefined; upcoming: Period<T> | undefined } {
  return {
    current: periodOn(periods, today),
    upcoming: periods.find((p) => p.validFrom > today),
  }
}

export interface YearEffect {
  /** Per month, in cents; negative for a decrease. */
  difference: number
  /** Of the current amount; undefined when it is zero. */
  percent: number | undefined
  year: number
  /** Months from the change to the end of its year. */
  months: number
  /** `difference` times `months`. */
  total: number
}

/** How a new amount from `from` changes the rest of that year. */
export function yearEffect(
  currentCents: number,
  newCents: number,
  from: IsoDate,
): YearEffect {
  const [year, month] = from.split('-').map(Number) as [number, number]
  const difference = newCents - currentCents
  const months = 13 - month
  return {
    difference,
    percent: currentCents === 0 ? undefined : (difference / currentCents) * 100,
    year,
    months,
    total: difference * months,
  }
}

/**
 * The financing charges added to the acquisition cost so far: over all the
 * flat's financing charges, the amount of every month up to and including
 * today's whose treatment on its first day is capitalised.
 */
export function accumulatedCapitalised(
  charges: readonly { id: string; periods: readonly Period<number>[] }[],
  /** The one-off months by financing charge id. */
  exceptions: Partial<Record<string, readonly MonthException[]>>,
  treatments: readonly Period<'income_recognised' | 'capitalised'>[],
  today: IsoDate,
): number {
  let total = 0
  const last = monthOf(today)
  for (const { id, periods } of charges) {
    const first = periods.at(0)
    if (first === undefined) {
      continue
    }
    for (let month = monthOf(first.validFrom); month <= last;) {
      if (valueInMonth(treatments, month) === 'capitalised') {
        total += amountInMonth(periods, exceptions[id] ?? [], month)?.cents ?? 0
      }
      month = nextMonth(month)
    }
  }
  return total
}

/**
 * A charge has ended when its amount today is 0 and no later period starts
 * (spec: "Ending a financing charge").
 */
export function isEnded(
  periods: readonly Period<number>[],
  today: IsoDate,
): boolean {
  const current = periodOn(periods, today)
  return current?.value === 0 && current === periods.at(-1)
}
