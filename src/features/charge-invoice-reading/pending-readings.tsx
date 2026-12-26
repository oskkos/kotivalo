// Readings that outlive the add document form (openspec:
// read-paper-on-file-choice, design decision 7), as `handoff.ts` keeps a file
// across a page change: when the user saves before a paper's reading has come,
// the form hands the reading's promise here, with the new document's id. The
// chain, reading and then storing it with the document, belongs to this module
// and not to a component, so it finishes also when the user leaves the details
// page for another page of the app. The browser keeps it in memory only: a
// reload loses it, and the card then offers *Lue tekoälyllä*.
import { clientLog } from '#/lib/client-log'
import { attachReading } from './functions'
import type { ChargeReadingStatus } from './useChargeInvoiceReading'

/** How a reading made on the form ended: sealed for the document, or why not. */
export type PaperReadResult =
  | { ok: true; sealed: string }
  | {
      ok: false
      status: Exclude<ChargeReadingStatus, { name: 'idle' | 'reading' }>
    }

/** How a reading that came after the save ended. */
export type PendingOutcome =
  | { name: 'attached' }
  | Exclude<ChargeReadingStatus, { name: 'idle' | 'reading' }>

const pending = new Map<string, Promise<PendingOutcome>>()

/**
 * Follows `reading` and stores what it gives with the document, once. The
 * entry goes when the outcome is known.
 */
export function followReading(request: {
  propertyId: string
  documentId: string
  reading: Promise<PaperReadResult>
}): void {
  const { propertyId, documentId } = request
  const chain = (async (): Promise<PendingOutcome> => {
    try {
      const read = await request.reading
      if (!read.ok) {
        return read.status
      }
      const result = await attachReading({
        data: { propertyId, documentId, reading: read.sealed },
      })
      return result.ok && result.hasReading
        ? { name: 'attached' }
        : { name: 'failed' }
    } catch (error) {
      // A lost connection is logged as a warning by clientLog itself.
      clientLog.error('charge_invoice.attach_failed', {}, error)
      return { name: 'failed' }
    } finally {
      pending.delete(documentId)
    }
  })()
  pending.set(documentId, chain)
}

/** The reading that is on its way to the document, if one is. */
export function pendingReading(
  documentId: string,
): Promise<PendingOutcome> | undefined {
  return pending.get(documentId)
}
