// What the rent form suggests for a tenancy (openspec: rent-increases, "The
// suggestion in the rent form"): the terms, the index figures and the rent put
// together. Pure.
import type { IsoDate } from '#/lib/dates'
import {
  indexSuggestion,
  percentageSuggestion,
  type IndexOption,
  type MonthFigure,
} from './suggestion'
import type { RentIncreaseTerms } from './terms'

/** The index figures a form needs, or that they could not be read. */
export type FormFigures =
  | { state: 'unavailable' }
  | {
      state: 'ready'
      /** The latest month kept. */
      latest: MonthFigure
      /** The month a year before the latest, when kept. */
      yearEarlier: MonthFigure | null
      /** What the latest rent period's increase used, when it stored it. */
      previous: MonthFigure | null
      /** Every month kept, for the terms form (`'all'` only). */
      all: MonthFigure[] | null
    }

export type FormSuggestion =
  | {
      kind: 'index'
      options: readonly [IndexOption, ...IndexOption[]]
      /** The latest month used, its first day. */
      latestMonth: IsoDate
    }
  | { kind: 'percentage'; amount: number; basisPoints: number }
  /** The index is not above the current rent. */
  | { kind: 'no_room' }
  /** The index figures could not be read. */
  | { kind: 'unavailable' }

/**
 * Null without terms to compute from: none, other terms, or no rent yet.
 * `currentRent` is the amount of the latest rent period, in cents.
 */
export function formSuggestion(
  terms: RentIncreaseTerms | null,
  figures: FormFigures | null,
  currentRent: number | undefined,
): FormSuggestion | null {
  if (terms === null || currentRent === undefined) {
    return null
  }
  if (terms.method === 'percentage' && terms.percentage !== null) {
    return {
      kind: 'percentage',
      ...percentageSuggestion(currentRent, terms.percentage),
    }
  }
  const { referenceMonth, referenceFigure, referenceRent } = terms
  if (
    terms.method !== 'index' ||
    referenceMonth === null ||
    referenceFigure === null ||
    referenceRent === null
  ) {
    return null
  }
  if (figures?.state !== 'ready') {
    return { kind: 'unavailable' }
  }
  const { options } = indexSuggestion({
    currentRent,
    terms: { referenceMonth, referenceFigure, referenceRent },
    latest: figures.latest,
    yearEarlier: figures.yearEarlier ?? undefined,
    previous: figures.previous ?? undefined,
  })
  const [first, ...rest] = options
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- the list may be empty
  if (first === undefined) {
    return { kind: 'no_room' }
  }
  return {
    kind: 'index',
    options: [first, ...rest],
    latestMonth: figures.latest.month,
  }
}
