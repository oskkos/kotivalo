// Correcting a charge invoice's reading (openspec: charge-invoice-reading,
// "Correcting a charge invoice's reading"): the user's start months, amounts
// and chosen charges are stored with the reading. Nothing of the flat changes
// until the suggestion is accepted.
import { missed, recordOnFlat } from '#/features/plus/recording.server'
import { occupantsOn } from '#/features/usage-charges/months'
import type { LineType, StoredReading } from './stored-reading'
import type { SaveCorrectionsInput } from './schemas'
import {
  comparedMonth,
  hash,
  withTypedAmount,
  type FlatForSuggestion,
} from './suggest'
import {
  loadFlat,
  type ChargeInvoiceDeps,
  type ChargeLabels,
} from './view.server'

const documentNotFound = { ok: false, reason: 'document_not_found' } as const
const changed = { ok: false, reason: 'amount_changed' } as const
const startRequired = {
  ok: false,
  reason: 'charge_invoice_start_required',
} as const

/** Whether a line of the type may be set to the target. */
function targetFits(
  type: LineType,
  target: string,
  labels: ChargeLabels,
): boolean {
  if (type === 'extra_maintenance' || type === 'project') {
    return false
  }
  if (target === 'skip') {
    return true
  }
  if (type === 'maintenance') {
    return target === 'maintenance'
  }
  if (target === 'new') {
    return true
  }
  if (type === 'financing') {
    return labels.financing.some((charge) => charge.id === target)
  }
  const kind = type === 'telecom' || type === 'other' ? 'other' : type
  return labels.usage.some(
    (charge) => charge.id === target && charge.kind === kind,
  )
}

export type SaveCorrectionsResult =
  | { ok: true }
  | {
      ok: false
      reason:
        | typeof documentNotFound.reason
        | typeof changed.reason
        | typeof startRequired.reason
        | 'property_not_found'
        | 'sharing_owner_only'
        | 'flat_read_only'
    }

/** The corrections applied to the reading, or undefined when they don't fit it. */
function corrected(
  reading: StoredReading,
  input: SaveCorrectionsInput,
  { flat, labels }: { flat: FlatForSuggestion; labels: ChargeLabels },
): StoredReading | typeof startRequired | undefined {
  if (input.periods.length !== reading.periods.length) {
    return undefined
  }
  const periods = []
  for (const [at, period] of reading.periods.entries()) {
    const fix = input.periods[at]
    if (fix.lines.length !== period.lines.length) {
      return undefined
    }
    const start = fix.start === null ? period.start : `${fix.start}-01`
    if (start === null) {
      return startRequired
    }
    const occupants = occupantsOn(
      flat.tenancies,
      `${comparedMonth(start, flat.ownedFrom)}-01`,
    )
    const lines = []
    for (const [index, line] of period.lines.entries()) {
      const edit = fix.lines[index]
      const next =
        edit.amount === null
          ? { ...line }
          : { ...withTypedAmount(line, edit.amount, occupants) }
      delete next.target
      // "maintenance" for a maintenance line is the automatic match.
      const target =
        edit.target === 'maintenance' && line.type === 'maintenance'
          ? null
          : edit.target
      if (target !== null && !targetFits(line.type, target, labels)) {
        return undefined
      }
      lines.push(target === null ? next : { ...next, target })
    }
    periods.push({ ...period, start, lines })
  }
  return { ...reading, periods }
}

export async function saveChargeInvoiceCorrections(
  deps: ChargeInvoiceDeps,
  input: SaveCorrectionsInput,
): Promise<SaveCorrectionsResult> {
  const { propertyId, documentId } = input
  return recordOnFlat<
    | { ok: true }
    | typeof documentNotFound
    | typeof changed
    | typeof startRequired,
    typeof changed
  >(deps, propertyId, async () => {
    const [document, stored, loaded] = await Promise.all([
      deps.readings.document(documentId),
      deps.readings.find(documentId),
      loadFlat(deps, propertyId),
    ])
    if (
      document?.propertyId !== propertyId ||
      document.kind !== 'housing_company' ||
      !stored ||
      !loaded
    ) {
      return documentNotFound
    }
    // Accepted or corrected since the page was opened: saving would undo it,
    // e.g. set a line back to a new charge that exists by now.
    if (hash(stored.stored) !== input.version) {
      return changed
    }
    const result = corrected(stored.reading, input, loaded)
    if (result === undefined) {
      return changed
    }
    if ('ok' in result) {
      return startRequired
    }
    const saved = await deps.readings.saveCorrections(
      deps.userId,
      documentId,
      stored.stored,
      result,
      deps.now(),
    )
    if (!saved) {
      return missed(changed)
    }
    deps.log.info('charge_invoice.corrected', { propertyId, documentId })
    return { ok: true }
  })
}
