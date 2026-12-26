// What the statistics page shows, from the flats' months (openspec:
// statistics, "The net result chart", "The comparison with the period
// before", "Occupancy rate and costs as a share of income"). Pure functions:
// the server sends the months, and the server rendering and the browser run
// this same function, so changing the view or the flat needs no request.
import type { Month } from '#/features/recurring-amounts/periods'
import type { IsoDate } from '#/lib/dates'
import {
  BREAKDOWN,
  noAmounts,
  sideTotal,
  type Amounts,
  type BreakdownKey,
} from './breakdown'
import { lastFullMonth, type FlatStatistics, type MonthFigures } from './months'

/** *Kuukausittain* (the default) or *Vuosittain*. */
export type ViewMode = 'month' | 'year'

/** The 12 latest full months are shown and compared. */
export const MONTHS_SHOWN = 12

const monthIndex = (month: Month): number =>
  Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1

const monthAt = (index: number): Month =>
  `${String(Math.floor(index / 12))}-${String((index % 12) + 1).padStart(2, '0')}`

const earlierMonth = (month: Month, months: number): Month =>
  monthAt(monthIndex(month) - months)

export interface MonthRange {
  from: Month
  to: Month
}

/** One bar: a month, or the months counted of a year. */
export interface Bar extends MonthRange {
  /** `YYYY-MM` for a month, `YYYY` for a year. */
  key: string
  /** Cents of each category, which the income and the costs add up. */
  amounts: Amounts
  income: number
  costs: number
  /** Income minus costs, cents. */
  net: number
  /** A year of which only some months count: the months are named. */
  partial: boolean
}

/** The categories with an amount in any of the bars, in their fixed order. */
export const categoriesIn = (bars: readonly Bar[]): BreakdownKey[] =>
  BREAKDOWN.filter((_, i) => bars.some((bar) => bar.amounts[i] !== 0)).map(
    ({ key }) => key,
  )

export type Comparison =
  | {
      kind: 'difference'
      /** The period's net result minus the period before's, cents. */
      cents: number
      against: MonthRange
    }
  | { kind: 'unavailable' }
  /** The yearly view covers every month, so no period comes before it. */
  | { kind: 'none' }

/** A rate in whole percent, or why there is none. */
export type Rate =
  | { kind: 'percent'; percent: number }
  | { kind: 'none'; reason: 'no_days' | 'no_income' }

export interface Figures {
  view: ViewMode
  /** Oldest first. */
  bars: Bar[]
  /** The period the sum, the comparison and the rates are for. */
  period: MonthRange
  /** The period's cents of each category. */
  amounts: Amounts
  income: number
  costs: number
  net: number
  comparison: Comparison
  occupancy: Rate
  costsShare: Rate
}

/** Months added up, with the totals of the categories. */
interface Sum {
  amounts: number[]
  income: number
  costs: number
  days: number
  occupied: number
}

const none = () => ({ amounts: noAmounts(), days: 0, occupied: 0 })

function addTo(
  sum: { amounts: number[]; days: number; occupied: number },
  month: MonthFigures,
) {
  month.amounts.forEach((cents, i) => {
    sum.amounts[i] += cents
  })
  sum.days += month.days
  sum.occupied += month.occupied
}

/** The flats' months added up for each month of the range. */
function monthTotals(
  flats: readonly FlatStatistics[],
  from: Month,
  to: Month,
): MonthFigures[] {
  const first = monthIndex(from)
  const totals = Array.from({ length: monthIndex(to) - first + 1 }, none)
  for (const flat of flats) {
    if (flat.start === null) {
      continue
    }
    const offset = monthIndex(flat.start) - first
    flat.months.forEach((month, i) => {
      // Months before the range or after it are not counted.
      if (offset + i >= 0 && offset + i < totals.length) {
        addTo(totals[offset + i], month)
      }
    })
  }
  return totals
}

function sumOf(months: readonly MonthFigures[]): Sum {
  const sum = none()
  for (const month of months) {
    addTo(sum, month)
  }
  return {
    ...sum,
    income: sideTotal(sum.amounts, 'income'),
    costs: sideTotal(sum.amounts, 'costs'),
  }
}

/** A share in whole percent, halves up. */
const percentOf = (part: number, whole: number): number =>
  Math.floor((200 * part + whole) / (2 * whole))

/**
 * The figures of the flats chosen, or null when none of them has a full
 * month of statistics yet. Flats without one are left out.
 */
export function statisticsFigures(
  flats: readonly FlatStatistics[],
  view: ViewMode,
  today: IsoDate,
): Figures | null {
  const counted = flats.filter((flat) => flat.start !== null)
  const starts = counted.flatMap((flat) =>
    flat.start === null ? [] : [flat.start],
  )
  if (counted.length === 0) {
    return null
  }
  const last = lastFullMonth(today)
  const start = starts.reduce((a, b) => (a < b ? a : b))
  const allMonths = monthTotals(counted, start, last)

  const barOf = (key: string, range: MonthRange, from: number, to: number) => {
    const sum = sumOf(allMonths.slice(from, to + 1))
    return { key, ...range, ...sum, net: sum.income - sum.costs }
  }

  let bars: Bar[]
  let period: MonthRange
  let against: MonthRange | null
  if (view === 'month') {
    const first = earlierMonth(last, MONTHS_SHOWN - 1)
    const from = first < start ? start : first
    period = { from, to: last }
    bars = []
    for (let i = monthIndex(from); i <= monthIndex(last); i++) {
      const month = monthAt(i)
      const range = { from: month, to: month }
      const index = i - monthIndex(start)
      bars.push({ ...barOf(month, range, index, index), partial: false })
    }
    against =
      monthIndex(last) - monthIndex(from) + 1 === MONTHS_SHOWN
        ? {
            from: earlierMonth(last, 2 * MONTHS_SHOWN - 1),
            to: earlierMonth(last, MONTHS_SHOWN),
          }
        : null
  } else {
    const firstYear = Number(start.slice(0, 4))
    const lastYear = Number(last.slice(0, 4))
    bars = []
    for (let year = firstYear; year <= lastYear; year++) {
      const from = `${String(year)}-01` < start ? start : `${String(year)}-01`
      const to = `${String(year)}-12` > last ? last : `${String(year)}-12`
      const range = { from, to }
      const partial =
        from !== `${String(year)}-01` || to !== `${String(year)}-12`
      bars.push({
        ...barOf(
          String(year),
          range,
          monthIndex(from) - monthIndex(start),
          monthIndex(to) - monthIndex(start),
        ),
        partial,
      })
    }
    // Every year shown: the statistics start where the span starts, so
    // there is no earlier period of the same length to compare with.
    period = { from: bars[0].from, to: last }
    against = null
  }

  const periodMonths = allMonths.slice(
    monthIndex(period.from) - monthIndex(start),
    monthIndex(period.to) - monthIndex(start) + 1,
  )
  const total = sumOf(periodMonths)
  const net = total.income - total.costs

  let comparison: Comparison =
    view === 'year' ? { kind: 'none' } : { kind: 'unavailable' }
  if (against !== null && starts.every((s) => s <= against.from)) {
    const before = sumOf(monthTotals(counted, against.from, against.to))
    comparison = {
      kind: 'difference',
      cents: net - (before.income - before.costs),
      against,
    }
  }

  return {
    view,
    bars,
    period,
    amounts: total.amounts,
    income: total.income,
    costs: total.costs,
    net,
    comparison,
    occupancy:
      total.days === 0
        ? { kind: 'none', reason: 'no_days' }
        : { kind: 'percent', percent: percentOf(total.occupied, total.days) },
    costsShare:
      total.income === 0
        ? { kind: 'none', reason: 'no_income' }
        : { kind: 'percent', percent: percentOf(total.costs, total.income) },
  }
}
