// Correcting a paper's summary (openspec: charge-invoice-reading, "Correcting a
// paper's summary"): the text and status of the points, the day, time and
// description of the dates, and removing any of them. Nothing can be added,
// the page number stays as it was read, and the charges and the treatment are
// not touched. It is not a change of the flat and not "checking the charges":
// `reviewed_at` stays as it is.
import { missed, recordOnFlat } from '#/features/plus/recording.server'
import type { SaveSummaryInput } from './schemas'
import type { StoredReading } from './stored-reading'
import { hash } from './suggest'
import type { ChargeInvoiceDeps } from './view.server'

const documentNotFound = { ok: false, reason: 'document_not_found' } as const
const changed = { ok: false, reason: 'paper_changed' } as const

export type SaveSummaryResult =
  | { ok: true }
  | {
      ok: false
      reason:
        | typeof documentNotFound.reason
        | typeof changed.reason
        | 'property_not_found'
        | 'sharing_owner_only'
        | 'flat_read_only'
    }

/**
 * The stored items the edits keep, with each edit applied, in the stored
 * order; undefined when an edit names an item the list doesn't have or names
 * one twice, which is how a page could add one.
 */
function kept<T, E extends { index: number }>(
  stored: readonly T[],
  edits: readonly E[],
  apply: (item: T, edit: E) => T,
): T[] | undefined {
  const indexes = new Set(edits.map((edit) => edit.index))
  if (
    indexes.size !== edits.length ||
    edits.some((edit) => edit.index >= stored.length)
  ) {
    return undefined
  }
  return [...edits]
    .sort((a, b) => a.index - b.index)
    .map((edit) => apply(stored[edit.index], edit))
}

/** The reading with the corrected summary, or undefined when it doesn't fit. */
function corrected(
  reading: StoredReading,
  input: SaveSummaryInput,
): StoredReading | undefined {
  const summary = kept(reading.summary ?? [], input.points, (point, edit) => ({
    ...point,
    text: edit.text,
    status: edit.status,
  }))
  const dates = kept(reading.dates ?? [], input.dates, (date, edit) => ({
    ...date,
    date: edit.date,
    time: edit.time,
    what: edit.what,
  }))
  if (summary === undefined || dates === undefined) {
    return undefined
  }
  return { ...reading, summary, dates, summaryCorrected: true }
}

export async function saveSummaryCorrections(
  deps: ChargeInvoiceDeps,
  input: SaveSummaryInput,
): Promise<SaveSummaryResult> {
  const { propertyId, documentId } = input
  return recordOnFlat<
    { ok: true } | typeof documentNotFound | typeof changed,
    typeof changed
  >(deps, propertyId, async () => {
    const [document, stored] = await Promise.all([
      deps.readings.document(documentId),
      deps.readings.find(documentId),
    ])
    if (
      document?.propertyId !== propertyId ||
      document.kind !== 'housing_company' ||
      !stored
    ) {
      return documentNotFound
    }
    // Corrected, accepted or read again since the page was opened. Checked
    // before an empty summary: someone may have removed everything meanwhile.
    if (hash(stored.stored) !== input.version) {
      return changed
    }
    if (!stored.reading.summary?.length && !stored.reading.dates?.length) {
      return documentNotFound
    }
    const result = corrected(stored.reading, input)
    if (result === undefined) {
      return changed
    }
    const saved = await deps.readings.saveSummary(
      deps.userId,
      documentId,
      stored.stored,
      result,
      deps.now(),
    )
    if (!saved) {
      return missed(changed)
    }
    deps.log.info('charge_invoice.summary_corrected', {
      propertyId,
      documentId,
    })
    return { ok: true }
  })
}
