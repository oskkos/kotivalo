// A flat's statistics by month (openspec: statistics, "The start of a flat's
// statistics", "The net result of a month", "Occupancy rate and costs as a
// share of income"). A pure function over plain values: nothing is stored.
// The share rules are the year summary's (`shareOn`), the month rules those
// of the charges and usage charges, but the counting differs on purpose: rent
// counts in the month it is for, and improvements and financing charges in
// full in the month paid, because the page shows money, not tax.
import {
  amountInMonth,
  monthOf,
  nextMonth,
  type Month,
} from '#/features/recurring-amounts/periods'
import { usageChargesOfMonth } from '#/features/usage-charges/months'
import {
  holderShare,
  shareOn,
  type Holder,
} from '#/features/year-summary/shares'
import type {
  FlatYearInput,
  SummaryEntry,
  SummaryPayment,
  SummaryTenancy,
} from '#/features/year-summary/summary'
import type { IsoDate } from '#/lib/dates'
import {
  ENTRY_BREAKDOWN,
  INDEX,
  noAmounts,
  type Amounts,
  type BreakdownKey,
} from './breakdown'

/**
 * What the statistics read of a flat: the year summary's input, narrowed to
 * what is counted (no tenant names, notes or deduction choices, and no
 * treatments: a financing charge counts whatever its treatment).
 */
export type FlatStatisticsInput = Pick<
  FlatYearInput,
  'ownership' | 'charges' | 'usageCharges' | 'depositReturns'
> & {
  tenancies: readonly Pick<
    SummaryTenancy,
    'validFrom' | 'validTo' | 'occupants'
  >[]
  payments: readonly Pick<SummaryPayment, 'month' | 'amount' | 'paidOn'>[]
  entries: readonly Pick<SummaryEntry, 'category' | 'amount' | 'date'>[]
}

/** The statistics go back at most to January this many years before the current year. */
export const YEARS_BACK = 9

/** One full month at the holder's share. */
export interface MonthFigures {
  /** Cents of each category, each rounded once: every sum is made of these. */
  amounts: Amounts
  /** The days counted for the occupancy rate. */
  days: number
  /** Of those, the days a tenancy ran. */
  occupied: number
}

export interface FlatStatistics {
  /** The first month counted; null when no full month has statistics yet. */
  start: Month | null
  /** From `start` to the last full month, without gaps. */
  months: MonthFigures[]
}

const WHOLE = 10000

/** Rounds `sum of amount × basis points` to cents, halves up. */
const toCents = (weighted: number): number =>
  Math.floor((2 * weighted + WHOLE) / (2 * WHOLE))

/** The first month the statistics may show: January nine years back. */
export const windowStart = (today: IsoDate): Month =>
  `${String(Number(today.slice(0, 4)) - YEARS_BACK)}-01`

/** The latest full month: the one before the current month. */
export function lastFullMonth(today: IsoDate): Month {
  const [year, month] = monthOf(today).split('-').map(Number) as [
    number,
    number,
  ]
  return month === 1
    ? `${String(year - 1)}-12`
    : `${String(year)}-${String(month - 1).padStart(2, '0')}`
}

interface Span {
  from: IsoDate
  /** Null: open-ended. */
  to: IsoDate | null
}

const later = (a: IsoDate, b: IsoDate): IsoDate => (a > b ? a : b)

/** A span in day numbers; an open end is infinity. */
interface DaySpan {
  from: number
  to: number
}

/** Days since 1970-01-01, by arithmetic: no string or `Date` work in the loop. */
function dayNumber(date: IsoDate): number {
  const m = Number(date.slice(5, 7))
  const y = Number(date.slice(0, 4)) - (m <= 2 ? 1 : 0)
  const d = Number(date.slice(8, 10))
  const era = Math.floor(y / 400)
  const yearOfEra = y - era * 400
  const dayOfYear = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1
  const dayOfEra =
    yearOfEra * 365 +
    Math.floor(yearOfEra / 4) -
    Math.floor(yearOfEra / 100) +
    dayOfYear
  return era * 146097 + dayOfEra - 719468
}

const daySpan = (span: Span): DaySpan => ({
  from: dayNumber(span.from),
  to: span.to === null ? Number.POSITIVE_INFINITY : dayNumber(span.to),
})

/** The tenancies' days as spans that don't overlap, so a day counts once. */
function mergedTenancySpans(input: FlatStatisticsInput): Span[] {
  const sorted = input.tenancies
    .map((t): Span => ({ from: t.validFrom, to: t.validTo }))
    .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0))
  const merged: Span[] = []
  for (const span of sorted) {
    const last = merged.at(-1)
    if (last === undefined || (last.to !== null && last.to < span.from)) {
      merged.push({ ...span })
    } else if (last.to !== null && (span.to === null || span.to > last.to)) {
      last.to = span.to
    }
  }
  return merged
}

/** Sums of amount × basis points by month and category. */
class Monthly {
  private readonly sums = new Map<Month, number[]>()

  add(month: Month, key: BreakdownKey, cents: number, basisPoints: number) {
    let sums = this.sums.get(month)
    if (sums === undefined) {
      sums = noAmounts()
      this.sums.set(month, sums)
    }
    sums[INDEX[key]] += cents * basisPoints
  }

  cents(month: Month): Amounts {
    return this.sums.get(month)?.map(toCents) ?? noAmounts()
  }
}

/**
 * The flat's months for the holder, on `today` (in Finland): from the first
 * month with a recorded rent payment or an entry that isn't an improvement,
 * counting only those on whose date the holder had a share, to the last
 * full month, and at most from January nine years back.
 */
export function flatStatistics(
  input: FlatStatisticsInput,
  holder: Holder,
  today: IsoDate,
): FlatStatistics {
  const last = lastFullMonth(today)
  const floor = windowStart(today)
  const shareAt = (date: IsoDate) => shareOn(input.ownership, holder, date)

  // Entries of each month are found once, by the month of their date.
  const sums = new Monthly()
  let first = null as Month | null
  const startsAt = (month: Month) => {
    if (first === null || month < first) {
      first = month
    }
  }

  for (const payment of input.payments) {
    const share = shareAt(payment.paidOn)
    if (share > 0) {
      sums.add(payment.month, 'rent_payments', payment.amount, share)
      startsAt(payment.month)
    }
  }
  for (const entry of input.entries) {
    const share = shareAt(entry.date)
    if (share === 0) {
      continue
    }
    const month = monthOf(entry.date)
    sums.add(month, ENTRY_BREAKDOWN[entry.category], entry.amount, share)
    // An improvement can be recorded years later for its deduction: it
    // doesn't start the statistics.
    if (entry.category !== 'improvement') {
      startsAt(month)
    }
  }
  for (const depositReturn of input.depositReturns ?? []) {
    const share = shareAt(depositReturn.returnedOn)
    if (share > 0 && depositReturn.damageKept > 0) {
      sums.add(
        monthOf(depositReturn.returnedOn),
        'other_income',
        depositReturn.damageKept,
        share,
      )
    }
  }

  const start = first === null ? null : first < floor ? floor : first
  if (start === null || start > last) {
    return { start: null, months: [] }
  }

  const tenancySpans = mergedTenancySpans(input)
  const firstTenancy = input.tenancies.reduce<IsoDate | null>(
    (earliest, t) =>
      earliest === null || t.validFrom < earliest ? t.validFrom : earliest,
    null,
  )
  const countFrom =
    firstTenancy === null ? null : dayNumber(later(`${start}-01`, firstTenancy))
  const tenancyDays = tenancySpans.map(daySpan)
  const ownedDays = input.ownership
    .filter((period) => holderShare(period, holder) > 0)
    .map((period) => daySpan({ from: period.validFrom, to: period.validTo }))

  const months: MonthFigures[] = []
  let monthStart = dayNumber(`${start}-01`)
  for (let month = start; month <= last;) {
    const firstDay = `${month}-01`
    const following = nextMonth(month)
    const nextStart = dayNumber(`${following}-01`)
    const share = shareAt(firstDay)
    if (share > 0) {
      const { maintenance, financing, exceptions } = input.charges
      sums.add(
        month,
        'maintenance_charge',
        amountInMonth(maintenance, exceptions.maintenance ?? [], month)
          ?.cents ?? 0,
        share,
      )
      for (const { id, periods } of financing) {
        sums.add(
          month,
          'financing_charges',
          amountInMonth(periods, exceptions[id] ?? [], month)?.cents ?? 0,
          share,
        )
      }
      sums.add(
        month,
        'usage_charges',
        usageChargesOfMonth(input.usageCharges, input.tenancies, month)
          ?.total ?? 0,
        share,
      )
    }

    let days = 0
    let occupied = 0
    if (countFrom !== null) {
      const from = Math.max(monthStart, countFrom)
      const to = nextStart - 1
      for (const owned of ownedDays) {
        const ownedFrom = Math.max(owned.from, from)
        const ownedTo = Math.min(owned.to, to)
        if (ownedFrom > ownedTo) {
          continue
        }
        days += ownedTo - ownedFrom + 1
        for (const tenancy of tenancyDays) {
          const overlap =
            Math.min(ownedTo, tenancy.to) - Math.max(ownedFrom, tenancy.from)
          if (overlap >= 0) {
            occupied += overlap + 1
          }
        }
      }
    }
    months.push({
      amounts: sums.cents(month),
      days,
      occupied,
    })
    month = following
    monthStart = nextStart
  }
  return { start, months }
}
