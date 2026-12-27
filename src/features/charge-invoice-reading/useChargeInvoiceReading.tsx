// Reading a charge invoice from its details page (openspec:
// charge-invoice-reading, "Reading a charge invoice"). The hook asks the
// server to read the document's stored file and then tells the page to load
// the card again. A failure leaves the button, so the user may try again. The
// page never starts a reading by itself; a reading that is on its way from
// the add form (`pending-readings.tsx`) is followed, and a file too large to
// read is told at once (openspec: read-paper-on-file-choice).
import { useEffect, useRef, useState } from 'react'
import { clientLog } from '#/lib/client-log'
import { demoRefusalReason } from '#/lib/demo'
import {
  returnTime,
  type ReturnTime,
} from '#/features/receipt-reading/return-time'
import { readChargeInvoice, rereadChargeInvoice } from './functions'
import { pendingReading } from './pending-readings'

/** What the card says about a reading that isn't there yet. */
export type ChargeReadingStatus =
  | { name: 'idle' }
  | { name: 'reading' }
  | { name: 'failed' }
  /** The demo sends nothing to AI. */
  | { name: 'demo' }
  | { name: 'limit'; returns: ReturnTime }
  | { name: 'too_large' }

export function useChargeInvoiceReading(options: {
  propertyId: string
  documentId: string
  /** The document's file is over the size that is read. */
  tooLarge?: boolean
  /** After a reading is stored: load the card again. */
  onRead: () => Promise<void>
}) {
  // A reading on its way from the form shows at once, so the button doesn't
  // flash. It is browser-only: a page loaded from the server has none.
  const [status, setStatus] = useState<ChargeReadingStatus>(() =>
    pendingReading(options.documentId)
      ? { name: 'reading' }
      : options.tooLarge
        ? { name: 'too_large' }
        : { name: 'idle' },
  )
  const followedRef = useRef<Promise<unknown>>(undefined)
  const onReadRef = useRef(options.onRead)
  useEffect(() => {
    onReadRef.current = options.onRead
  })
  useEffect(() => {
    const pending = pendingReading(options.documentId)
    if (!pending || followedRef.current === pending) {
      return
    }
    followedRef.current = pending
    void pending.then(async (outcome) => {
      if (outcome.name === 'attached') {
        await onReadRef.current()
        setStatus({ name: 'idle' })
      } else {
        setStatus(outcome)
      }
    })
  }, [options.documentId])
  // One reading at a time, also across a re-render in development.
  const runningRef = useRef(false)

  const run = async (read: typeof readChargeInvoice) => {
    if (runningRef.current) {
      return
    }
    runningRef.current = true
    setStatus({ name: 'reading' })
    try {
      const result = await read({
        data: {
          propertyId: options.propertyId,
          documentId: options.documentId,
        },
      })
      // A reading that changed meanwhile can't be read again: the card shows it.
      if (result.ok || result.reason === 'charge_invoice_changed') {
        await options.onRead()
        setStatus({ name: 'idle' })
      } else if (
        result.reason === 'reading_limit_reached' &&
        result.availableAt
      ) {
        setStatus({
          name: 'limit',
          returns: returnTime(new Date(result.availableAt), new Date()),
        })
      } else if (result.reason === 'reading_file_too_large') {
        setStatus({ name: 'too_large' })
      } else {
        setStatus({ name: 'failed' })
      }
    } catch (error) {
      // A lost connection is logged as a warning by clientLog itself.
      clientLog.error('charge_invoice.reading_failed', {}, error)
      setStatus(
        demoRefusalReason(error) ? { name: 'demo' } : { name: 'failed' },
      )
    } finally {
      runningRef.current = false
    }
  }

  return {
    status,
    start: () => run(readChargeInvoice),
    /** Reads the file again after the allowance cut the first reading. */
    again: () => run(rereadChargeInvoice),
  }
}
