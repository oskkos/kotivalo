// What a document's financing charge treatment suggests (openspec:
// charge-invoice-reading, "The financing charge treatment from a document";
// design decision 3). Pure: the stored treatment and the flat's treatment
// periods in, a status for the card and the month the treatment form is
// opened on. Computed on every view, never stored.
import {
  monthOf,
  periodOn,
  type Period,
} from '#/features/recurring-amounts/periods'
import type { IsoDate } from '#/lib/dates'
import type { FinancingTreatment } from '#/server/db/schema'
import type { StoredTreatment } from './stored-reading'

/**
 * What the card does with the treatment:
 * - `set`: decided, and the flat has none on the compared day: offer to set it
 * - `change`: decided, and the latest period, which the day is in, differs:
 *   offer to change it
 * - `same`: decided, and it is the flat's treatment on the compared day
 * - `between`: decided, and an earlier period that is not the latest differs:
 *   the form refuses a date there, so the card offers nothing
 * - `proposed`: only proposed by the board: shown, not offered
 * - `undecided`: the document doesn't say whether it is decided: shown, not offered
 */
export type TreatmentStatus =
  'set' | 'change' | 'same' | 'between' | 'proposed' | 'undecided'

export interface TreatmentSuggestion {
  /** What the document says. */
  treatment: FinancingTreatment
  /** The sentence it was read from, word for word. */
  sentence: string
  /** The flat's latest treatment period, whether in effect or starting later. */
  latest: Period<FinancingTreatment> | undefined
  /**
   * The period the document is compared with: the one in effect on
   * `comparedOn` when the document gives a start date (undefined when none
   * is), the latest period otherwise.
   */
  compared: Period<FinancingTreatment> | undefined
  /**
   * The day compared on: the first of the month the form opens on. Null when
   * the document gives no start date, so the latest period is compared.
   */
  comparedOn: IsoDate | null
  /** The start of the flat's first treatment period: the history's first date. */
  historyFrom: IsoDate | null
  status: TreatmentStatus
  /**
   * The first day of the month the form opens on, for `set` and `change`: the
   * month of the document's start date, or the ownership's first month when
   * that is later. Null when the document gives no start date.
   */
  month: IsoDate | null
}

/** What the comparison is made against: the flat's treatments and first month. */
export interface FlatTreatments {
  treatments: readonly Period<FinancingTreatment>[]
  /** The first day of the flat's first ownership period. */
  ownedFrom: IsoDate | null
}

function statusOf(
  treatment: StoredTreatment,
  compared: Period<FinancingTreatment> | undefined,
  latest: Period<FinancingTreatment> | undefined,
): TreatmentStatus {
  if (treatment.decided === 'proposed') {
    return 'proposed'
  }
  if (treatment.decided === 'unknown') {
    return 'undecided'
  }
  if (compared === undefined) {
    return 'set'
  }
  if (compared.value === treatment.value) {
    return 'same'
  }
  return compared === latest ? 'change' : 'between'
}

/** The first of the month of `from`, or of the ownership's first month when later. */
function formMonth(from: IsoDate, ownedFrom: IsoDate | null): IsoDate {
  const month = monthOf(from)
  const owned = ownedFrom === null ? month : monthOf(ownedFrom)
  return `${month < owned ? owned : month}-01`
}

/** The suggestion; undefined when the document states no treatment. */
export function treatmentSuggestion(
  treatment: StoredTreatment | null,
  flat: FlatTreatments,
): TreatmentSuggestion | undefined {
  if (treatment === null) {
    return undefined
  }
  const periods = [...flat.treatments].sort((a, b) =>
    a.validFrom.localeCompare(b.validFrom),
  )
  const latest = periods.at(-1)
  const comparedOn =
    treatment.from === null ? null : formMonth(treatment.from, flat.ownedFrom)
  const compared = comparedOn === null ? latest : periodOn(periods, comparedOn)
  const status = statusOf(treatment, compared, latest)
  const offered = status === 'set' || status === 'change'
  return {
    treatment: treatment.value,
    sentence: treatment.sentence,
    latest,
    compared,
    comparedOn,
    historyFrom: periods[0]?.validFrom ?? null,
    status,
    month: offered ? comparedOn : null,
  }
}
