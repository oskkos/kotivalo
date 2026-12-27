// Reading the chosen receipt for the entry form (openspec: receipt-reading,
// design decision 8). The hook sends the prepared file once it is chosen and
// keeps a sequence number: only the latest file's answer is told to the form,
// and none after the form was submitted. A failure never stops saving.
import { useRef, useState } from 'react'
import { clientLog } from '#/lib/client-log'
import { demoRefusalReason } from '#/lib/demo'
import { MAX_READING_BYTES } from '#/lib/receipt-reading'
import { ImageProblem, prepareUpload } from '#/lib/resize-image'
import { readReceipt } from './functions'
import { returnTime, type ReturnTime } from './return-time'
import type { Suggestion } from './suggestion'

/** What the receipt card tells about the reading. */
export type ReadingStatus =
  | { name: 'idle' }
  | { name: 'reading' }
  /** Fields were filled in; an invoice has no date, a missing category is told. */
  | { name: 'done'; kind: 'receipt' | 'invoice'; categoryMissing: boolean }
  | { name: 'failed' }
  /** The demo sends nothing to AI. */
  | { name: 'demo' }
  | { name: 'limit'; returns: ReturnTime }
  | { name: 'too_large' }
  | { name: 'nothing' }
  | { name: 'other' }
  | { name: 'housing_charge' }

/** The status a suggestion gives. */
export function statusOf(suggestion: Suggestion): ReadingStatus {
  if (suggestion.kind === 'housing_charge') {
    return { name: 'housing_charge' }
  }
  if (suggestion.kind === 'other') {
    return { name: 'other' }
  }
  const { amount, date, category, note } = suggestion
  if (amount === null && date === null && category === null && note === null) {
    return { name: 'nothing' }
  }
  return {
    name: 'done',
    kind: suggestion.kind,
    categoryMissing: category === null,
  }
}

export function useReceiptReading(options: {
  propertyId: string
  /** Called with the suggestion of the latest file, once. */
  onSuggestion: (suggestion: Suggestion) => void
}) {
  const [status, setStatus] = useState<ReadingStatus>({ name: 'idle' })
  const sequenceRef = useRef(0)
  // The latest file whose reading came, so it isn't read twice.
  const readFileRef = useRef<File>(undefined)

  /** Ends the reading in flight: its answer is dropped when it comes. */
  const drop = () => {
    sequenceRef.current += 1
    setStatus({ name: 'idle' })
  }

  /**
   * Reads the file once `allowed` answers true: the server refuses a reading
   * until the user's choice to turn it on is stored.
   */
  const read = async (file: File, allowed: Promise<boolean>) => {
    sequenceRef.current += 1
    const mine = sequenceRef.current
    setStatus({ name: 'reading' })
    try {
      const mayRead = await allowed
      if (mine !== sequenceRef.current) {
        return
      }
      if (!mayRead) {
        setStatus({ name: 'idle' })
        return
      }
      const prepared = await prepareUpload(file)
      if (mine !== sequenceRef.current) {
        return
      }
      if (prepared.size > MAX_READING_BYTES) {
        setStatus({ name: 'too_large' })
        return
      }
      const data = new FormData()
      data.set('propertyId', options.propertyId)
      data.set('receipt', prepared)
      const result = await readReceipt({ data })
      if (mine !== sequenceRef.current) {
        return
      }
      if (result.ok) {
        readFileRef.current = file
        setStatus(statusOf(result.suggestion))
        options.onSuggestion(result.suggestion)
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
      } else if (result.reason === 'reading_unavailable') {
        setStatus({ name: 'failed' })
      } else {
        // Not offered for this flat, or the file isn't one the save accepts:
        // the card says nothing, and saving reports a file problem itself.
        setStatus({ name: 'idle' })
      }
    } catch (error) {
      if (mine !== sequenceRef.current) {
        return
      }
      if (error instanceof ImageProblem) {
        // Saving shows the file's problem.
        setStatus({ name: 'idle' })
        return
      }
      // A lost connection is logged as a warning by clientLog itself.
      clientLog.error('receipt_reading.failed', {}, error)
      setStatus(
        demoRefusalReason(error) ? { name: 'demo' } : { name: 'failed' },
      )
    }
  }

  /** Whether the file's reading has come; a failed one can be tried again. */
  const hasRead = (file: File) => readFileRef.current === file

  return { status, read, hasRead, drop }
}
