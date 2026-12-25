// Reading a charge invoice from its details page (openspec:
// charge-invoice-reading, "Reading a charge invoice"). The hook asks the
// server to read the document's stored file and then tells the page to load
// the card again. A failure leaves the button, so the user may try again.
import { useRef, useState } from 'react'
import { clientLog } from '#/lib/client-log'
import {
  returnTime,
  type ReturnTime,
} from '#/features/receipt-reading/return-time'
import { readChargeInvoice } from './functions'

/** What the card says about a reading that isn't there yet. */
export type ChargeReadingStatus =
  | { name: 'idle' }
  | { name: 'reading' }
  | { name: 'failed' }
  | { name: 'limit'; returns: ReturnTime }
  | { name: 'too_large' }

export function useChargeInvoiceReading(options: {
  propertyId: string
  documentId: string
  /** After a reading is stored: load the card again. */
  onRead: () => Promise<void>
}) {
  const [status, setStatus] = useState<ChargeReadingStatus>({ name: 'idle' })
  // One reading at a time, also across a re-render in development.
  const runningRef = useRef(false)

  const start = async () => {
    if (runningRef.current) {
      return
    }
    runningRef.current = true
    setStatus({ name: 'reading' })
    try {
      const result = await readChargeInvoice({
        data: {
          propertyId: options.propertyId,
          documentId: options.documentId,
        },
      })
      if (result.ok) {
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
      setStatus({ name: 'failed' })
    } finally {
      runningRef.current = false
    }
  }

  return { status, start }
}
