// The rent and the charges of a flat over time (openspec: statistics, "The
// rent and charges of a flat over time"): from the recorded periods alone,
// so it shows something from the first day, before any payment is recorded.
// Tenant fees and usage charges are left out. A one-off month is drawn with
// its own amount and marked, but changes are compared between the usual
// amounts, so one exceptional month doesn't look like a raise. Amounts are
// the whole flat's, whoever's figures are chosen.
import type { ChargePeriods } from '#/features/recurring-amounts/charges'
import {
  amountInMonth,
  monthOf,
  nextMonth,
  type Month,
} from '#/features/recurring-amounts/periods'
import { tenancyMonth, type TenancyPeriods } from '#/features/tenancies/month'
import type { IsoDate } from '#/lib/dates'
import { windowStart } from './months'

/** What the trend reads of a tenancy. */
export interface TrendTenancy extends Pick<
  TenancyPeriods,
  'rent' | 'rentExceptions'
> {
  validFrom: IsoDate
  /** The last day; null while an open-ended tenancy runs. */
  validTo: IsoDate | null
}

export interface TrendInput {
  tenancies: readonly TrendTenancy[]
  charges: ChargePeriods
}

/** A month's amounts; undefined where there is none (a gap). */
export interface TrendPoint {
  month: Month
  rent: number | undefined
  charges: number | undefined
  /** Set when a one-off rent replaced the usual one. */
  rentOneOff?: true
  /** Set when a one-off charge replaced at least one of the usual ones. */
  chargesOneOff?: true
}

/** The amount now. */
export interface Current {
  cents: number
  /** The usual amount, when the current month is a one-off month. */
  usual?: number
  /** From the usual amount a year earlier to the usual amount now, when both months have one. */
  change: number | undefined
}

/** One line's amount in a month. */
interface MonthAmount {
  cents: number
  usual: number
  oneOff: boolean
}

interface MonthAmounts {
  month: Month
  rent: MonthAmount | undefined
  charges: MonthAmount | undefined
}

export interface Trend {
  /** The first month with a rent or a charge, at most January nine years back. */
  from: Month
  /** The current month: the lines go on to here. */
  to: Month
  /**
   * Oldest first: the first month, and each month in which an amount or its
   * one-off mark differs from the month before.
   */
  steps: TrendPoint[]
  rent: Current | undefined
  charges: Current | undefined
}

/** The rent of the tenancy running in the month, the one that started last when two ran. */
function rentIn(
  tenancies: readonly TrendTenancy[],
  month: Month,
): MonthAmount | undefined {
  // Months are compared as text: this runs for every month of every flat, and
  // the last day of a month would need a `Date` each time (months.cpu.test.ts).
  let running: TrendTenancy | undefined
  for (const tenancy of tenancies) {
    if (
      monthOf(tenancy.validFrom) <= month &&
      (tenancy.validTo === null || monthOf(tenancy.validTo) >= month) &&
      (running === undefined || tenancy.validFrom > running.validFrom)
    ) {
      running = tenancy
    }
  }
  if (running === undefined) {
    return undefined
  }
  const { rent, oneOff } = tenancyMonth(
    running,
    {
      rent: running.rent,
      rentExceptions: running.rentExceptions,
      occupants: [],
      fees: [],
    },
    month,
  )
  return rent === undefined
    ? undefined
    : {
        cents: rent,
        usual: oneOff?.usual ?? rent,
        oneOff: oneOff !== undefined,
      }
}

/** The maintenance charge and the financing charges together. */
function chargesIn(
  charges: ChargePeriods,
  month: Month,
): MonthAmount | undefined {
  let sum: MonthAmount | undefined
  const add = (
    periods: ChargePeriods['maintenance'],
    exceptions: ChargePeriods['exceptions'][string],
  ) => {
    const amount = amountInMonth(periods, exceptions ?? [], month)
    if (amount === undefined) {
      return
    }
    sum ??= { cents: 0, usual: 0, oneOff: false }
    sum.cents += amount.cents
    sum.usual += amount.oneOff?.usual ?? amount.cents
    sum.oneOff ||= amount.oneOff !== undefined
  }
  add(charges.maintenance, charges.exceptions.maintenance)
  for (const { id, periods } of charges.financing) {
    add(periods, charges.exceptions[id])
  }
  return sum
}

const sameAmount = (a: MonthAmount | undefined, b: MonthAmount | undefined) =>
  a?.cents === b?.cents && a?.oneOff === b?.oneOff

const yearEarlier = (month: Month): Month =>
  `${String(Number(month.slice(0, 4)) - 1)}${month.slice(4)}`

/** The trend up to the current month on `today`, or null with no rent or charge. */
export function rentAndCharges(
  input: TrendInput,
  today: IsoDate,
): Trend | null {
  const to = monthOf(today)
  const floor = windowStart(today)
  const at = (month: Month): MonthAmounts => ({
    month,
    rent: rentIn(input.tenancies, month),
    charges: chargesIn(input.charges, month),
  })
  const series: MonthAmounts[] = []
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
  const steps = shown
    .filter(
      (point, i) =>
        i === 0 ||
        !sameAmount(point.rent, shown[i - 1].rent) ||
        !sameAmount(point.charges, shown[i - 1].charges),
    )
    .map(({ month, rent, charges }): TrendPoint => ({
      month,
      rent: rent?.cents,
      charges: charges?.cents,
      ...(rent?.oneOff && { rentOneOff: true }),
      ...(charges?.oneOff && { chargesOneOff: true }),
    }))
  const now = shown[shown.length - 1]
  const earlier = series.find((point) => point.month === yearEarlier(to))
  const current = (
    value: MonthAmount | undefined,
    before: MonthAmount | undefined,
  ): Current | undefined =>
    value === undefined
      ? undefined
      : {
          cents: value.cents,
          ...(value.oneOff && { usual: value.usual }),
          change: before === undefined ? undefined : value.usual - before.usual,
        }
  return {
    from: shown[0]?.month,
    to,
    steps,
    rent: current(now.rent, earlier?.rent),
    charges: current(now.charges, earlier?.charges),
  }
}

/** A row of the rent and charges table: the months in which both amounts stayed the same. */
export interface TrendPeriod extends Pick<
  TrendPoint,
  'rent' | 'charges' | 'rentOneOff' | 'chargesOneOff'
> {
  from: Month
  /** The last month; undefined for the period that still holds. */
  to: Month | undefined
}

const previousMonth = (month: Month): Month => {
  const [year, m] = month.split('-').map(Number) as [number, number]
  return m === 1
    ? `${String(year - 1)}-12`
    : `${String(year)}-${String(m - 1).padStart(2, '0')}`
}

/**
 * The table's rows, newest first (openspec: statistics, "The figures of a
 * chart as a table"). A step lasts until the month before the next one, and
 * the last one still holds. A one-off month is a row of its own and never
 * open-ended: it is marked in the singular, and a one-off amount of the
 * current month doesn't go on.
 */
export function trendPeriods(trend: Trend): TrendPeriod[] {
  const periods: TrendPeriod[] = []
  trend.steps.forEach((step, i) => {
    const holds = i === trend.steps.length - 1
    const last = holds ? trend.to : previousMonth(trend.steps[i + 1].month)
    const { month, ...amounts } = step
    if (step.rentOneOff || step.chargesOneOff) {
      for (let at = month; at <= last; at = nextMonth(at)) {
        periods.push({ ...amounts, from: at, to: at })
      }
      return
    }
    periods.push({ ...amounts, from: month, to: holds ? undefined : last })
  })
  return periods.reverse()
}
