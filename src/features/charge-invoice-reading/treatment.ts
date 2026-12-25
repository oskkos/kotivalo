// What a document's financing charge treatment suggests (openspec:
// charge-invoice-reading, "The financing charge treatment from a document";
// design decision 3). Pure: the stored treatment and the flat's treatment
// periods in, a status for the card and the month the treatment form is
// opened on. Computed on every view, never stored.
import { monthOf, type Period } from '#/features/recurring-amounts/periods'
import type { IsoDate } from '#/lib/dates'
import type { FinancingTreatment } from '#/server/db/schema'
import type { StoredTreatment } from './stored-reading'

/**
 * What the card does with the treatment:
 * - `set`: decided, and the flat has none: offer to set it
 * - `change`: decided, and the flat's latest period differs: offer to change it
 * - `same`: decided, and it is the flat's latest treatment
 * - `proposed`: only proposed by the board: shown, not offered
 * - `undecided`: the document doesn't say whether it is decided: shown, not offered
 */
export type TreatmentStatus =
  'set' | 'change' | 'same' | 'proposed' | 'undecided'

export interface TreatmentSuggestion {
  /** What the document says. */
  treatment: FinancingTreatment
  /** The sentence it was read from, word for word. */
  sentence: string
  /** The flat's latest treatment period, whether in effect or starting later. */
  latest: Period<FinancingTreatment> | undefined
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
  latest: Period<FinancingTreatment> | undefined,
): TreatmentStatus {
  if (treatment.decided === 'proposed') {
    return 'proposed'
  }
  if (treatment.decided === 'unknown') {
    return 'undecided'
  }
  if (latest === undefined) {
    return 'set'
  }
  return latest.value === treatment.value ? 'same' : 'change'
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
  const latest = [...flat.treatments]
    .sort((a, b) => a.validFrom.localeCompare(b.validFrom))
    .at(-1)
  const status = statusOf(treatment, latest)
  const offered = status === 'set' || status === 'change'
  return {
    treatment: treatment.value,
    sentence: treatment.sentence,
    latest,
    status,
    month:
      offered && treatment.from !== null
        ? formMonth(treatment.from, flat.ownedFrom)
        : null,
  }
}
