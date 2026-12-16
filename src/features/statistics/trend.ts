// The rent and the charges of a flat over time (openspec: statistics, "The
// rent and charges of a flat over time"): from the recorded periods alone,
// so it shows something from the first day, before any payment is recorded.
// The usual level is drawn: tenant fees, usage charges and one-off months are
// left out. Amounts are the whole flat's, whoever's figures are chosen.
import type { ChargePeriods } from '#/features/recurring-amounts/charges'
import {
  monthOf,
  nextMonth,
  periodOn,
  valueInMonth,
  type Month,
  type Period,
} from '#/features/recurring-amounts/periods'
import { lastDayOfMonth, type IsoDate } from '#/lib/dates'
import { windowStart } from './months'

/** What the trend reads of a tenancy. */
export interface TrendTenancy {
  validFrom: IsoDate
  /** The last day; null while an open-ended tenancy runs. */
  validTo: IsoDate | null
  rent: readonly Period<number>[]
}

export interface TrendInput {
  tenancies: readonly TrendTenancy[]
  charges: Pick<ChargePeriods, 'maintenance' | 'financing'>
}

/** A month's usual amounts; undefined where there is none (a gap). */
export interface TrendPoint {
  month: Month
  rent: number | undefined
  charges: number | undefined
}

/** The amount now and, when both months have one, its change from a year earlier. */
export interface Current {
  cents: number
  change: number | undefined
}

export interface Trend {
  /** The first month with a rent or a charge, at most January nine years back. */
  from: Month
  /** The current month: the lines go on to here. */
  to: Month
  /** Oldest first: the first month, and each month either amount differs from the month before. */
  steps: TrendPoint[]
  rent: Current | undefined
  charges: Current | undefined
}

/** The rent of the tenancy running in the month, the one that started last when two ran. */
function rentIn(tenancies: readonly TrendTenancy[], month: Month) {
  const first = `${month}-01`
  const last = lastDayOfMonth(month)
  let running: TrendTenancy | undefined
  for (const tenancy of tenancies) {
    if (
      tenancy.validFrom <= last &&
      (tenancy.validTo === null || tenancy.validTo >= first) &&
      (running === undefined || tenancy.validFrom > running.validFrom)
    ) {
      running = tenancy
    }
  }
  if (running === undefined) {
    return undefined
  }
  return (
    valueInMonth(running.rent, month) ??
    // A tenancy that starts in the month has no rent on the 1st yet.
    (monthOf(running.validFrom) === month
      ? periodOn(running.rent, running.validFrom)?.value
      : undefined)
  )
}

/** The maintenance charge and the financing charges together. */
function chargesIn(
  charges: TrendInput['charges'],
  month: Month,
): number | undefined {
  let sum: number | undefined
  for (const periods of [
    charges.maintenance,
    ...charges.financing.map((charge) => charge.periods),
  ]) {
    const value = valueInMonth(periods, month)
    if (value !== undefined) {
      sum = (sum ?? 0) + value
    }
  }
  return sum
}

const yearEarlier = (month: Month): Month =>
  `${String(Number(month.slice(0, 4)) - 1)}${month.slice(4)}`

/** The trend up to the current month on `today`, or null with no rent or charge. */
export function rentAndCharges(
  input: TrendInput,
  today: IsoDate,
): Trend | null {
  const to = monthOf(today)
  const floor = windowStart(today)
  const at = (month: Month): TrendPoint => ({
    month,
    rent: rentIn(input.tenancies, month),
    charges: chargesIn(input.charges, month),
  })
  const series: TrendPoint[] = []
  for (let month = floor; month <= to; month = nextMonth(month)) {
    series.push(at(month))
  }
  const first = series.findIndex(
    (point) => point.rent !== undefined || point.charges !== undefined,
  )
  if (first === -1) {
    return null
  }
  const shown = series.slice(first)
  const steps = shown.filter(
    (point, i) =>
      i === 0 ||
      point.rent !== shown[i - 1]?.rent ||
      point.charges !== shown[i - 1]?.charges,
  )
  const now = shown[shown.length - 1]
  const earlier = series.find((point) => point.month === yearEarlier(to))
  const current = (
    value: number | undefined,
    before: number | undefined,
  ): Current | undefined =>
    value === undefined
      ? undefined
      : {
          cents: value,
          change: before === undefined ? undefined : value - before,
        }
  return {
    from: shown[0]?.month,
    to,
    steps,
    rent: current(now.rent, earlier?.rent),
    charges: current(now.charges, earlier?.charges),
  }
}
