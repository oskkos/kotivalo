// The new rent a tenancy's increase terms suggest (openspec: rent-increases,
// "The suggested rent from the index", "The suggested rent from a
// percentage"). Pure: no clock, no database. The owner decides the amount;
// this only works out what the terms allow and shows how.
import type { IsoDate } from '#/lib/dates'

/** A month's point figure; `month` is the month's first day. */
export interface MonthFigure {
  month: IsoDate
  figure: number
}

/** The index terms the calculation needs. */
export interface IndexTerms {
  /** The lease's reference month, its first day. */
  referenceMonth: IsoDate
  referenceFigure: number
  /** Cents. */
  referenceRent: number
}

/** The two amounts an index can suggest. */
export type IndexOptionKind = 'latest_year' | 'whole_change'

/** How an amount was worked out: `rent × latestFigure / baseFigure`. */
export interface Formula {
  /** Cents: the current rent, or the reference rent for the whole change. */
  rent: number
  latestFigure: number
  baseFigure: number
  latestMonth: IsoDate
  baseMonth: IsoDate
}

export interface IndexOption {
  kind: IndexOptionKind
  /** Cents. */
  amount: number
  /** The change from the current rent in tenths of a percent, rounded. */
  changeTenths: number
  formula: Formula
}

export interface IndexSuggestion {
  /** The latest year first, when offered: that is the default. */
  options: IndexOption[]
  /** Nothing is above the current rent. */
  noRoom: boolean
}

/** The largest rent and figure the integer arithmetic below is exact for. */
export const MAX_RENT_CENTS = 10_000_000
export const MAX_FIGURE = 100_000

/**
 * `value × numerator / denominator` rounded to the nearest whole number,
 * halves up, in integers: `floor((2 × value × numerator + denominator) /
 * (2 × denominator))`. Exact while `2 × value × numerator` stays under 2⁵³,
 * which a rent under 10 000 000 cents and a figure under 100 000 always do.
 */
export function roundedRatio(
  value: number,
  numerator: number,
  denominator: number,
): number {
  const product = 2 * value * numerator
  if (!Number.isSafeInteger(product) || denominator <= 0) {
    throw new RangeError('The rent or the figure is out of range')
  }
  return Math.floor((product + denominator) / (2 * denominator))
}

/** The change from `from` to `to` in tenths of a percent, rounded. */
function changeTenths(from: number, to: number): number {
  if (from <= 0) {
    return 0
  }
  return roundedRatio(to - from, 1000, from)
}

/**
 * The suggestion of index terms (design.md, decision 3):
 * - the latest year: the current rent × the latest figure / the comparison
 *   figure, which is the figure of the month a year before the latest month
 *   (`yearEarlier`) or, when it is later, the figure the latest rent period's
 *   increase used (`previous`);
 * - the whole change: the reference rent × the latest figure / the terms'
 *   point figure, the lease's upper limit.
 * The latest year is never more than the whole change, and only an amount
 * above the current rent is offered.
 */
export function indexSuggestion(input: {
  currentRent: number
  terms: IndexTerms
  latest: MonthFigure
  yearEarlier?: MonthFigure | undefined
  previous?: MonthFigure | undefined
}): IndexSuggestion {
  const { currentRent, terms, latest } = input
  const whole: IndexOption = {
    kind: 'whole_change',
    amount: roundedRatio(
      terms.referenceRent,
      latest.figure,
      terms.referenceFigure,
    ),
    changeTenths: 0,
    formula: {
      rent: terms.referenceRent,
      latestFigure: latest.figure,
      baseFigure: terms.referenceFigure,
      latestMonth: latest.month,
      baseMonth: terms.referenceMonth,
    },
  }
  const base = comparison(input.yearEarlier, input.previous)
  const options: IndexOption[] = []
  if (base !== undefined) {
    const amount = roundedRatio(currentRent, latest.figure, base.figure)
    if (amount > currentRent && amount <= whole.amount) {
      options.push({
        kind: 'latest_year',
        amount,
        changeTenths: changeTenths(currentRent, amount),
        formula: {
          rent: currentRent,
          latestFigure: latest.figure,
          baseFigure: base.figure,
          latestMonth: latest.month,
          baseMonth: base.month,
        },
      })
    }
  }
  if (whole.amount > currentRent) {
    options.push({
      ...whole,
      changeTenths: changeTenths(currentRent, whole.amount),
    })
  }
  return { options, noRoom: options.length === 0 }
}

/** The later of the month a year before and the figure the last increase used. */
function comparison(
  yearEarlier: MonthFigure | undefined,
  previous: MonthFigure | undefined,
): MonthFigure | undefined {
  if (yearEarlier === undefined) {
    return previous
  }
  if (previous !== undefined && previous.month > yearEarlier.month) {
    return previous
  }
  return yearEarlier
}

export interface PercentageSuggestion {
  /** Cents. */
  amount: number
  basisPoints: number
}

/** The current rent raised by the percentage, rounded to the cent. */
export function percentageSuggestion(
  currentRent: number,
  basisPoints: number,
): PercentageSuggestion {
  return {
    amount: roundedRatio(currentRent, 10_000 + basisPoints, 10_000),
    basisPoints,
  }
}
