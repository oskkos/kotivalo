// Reading the chosen housing company paper for the add document form
// (openspec: read-paper-on-file-choice, design decisions 4 and 6), as
// `useReceiptReading` does for a receipt, with these differences: the hook
// prepares a file once and keeps the prepared file, which is sent both for
// reading and for saving so that the server can tell the reading is of the
// saved file; it remembers the outcome of a file, so that changing the kind or
// the switch back needs no new reading; and a reading in flight can be
// followed after the form is saved. A failure never stops saving.
import { useRef, useState } from 'react'
import {
  returnTime,
  type ReturnTime,
} from '#/features/receipt-reading/return-time'
import { clientLog } from '#/lib/client-log'
import { demoRefusalReason } from '#/lib/demo'
import { MAX_READING_BYTES } from '#/lib/receipt-reading'
import { ImageProblem, prepareUpload } from '#/lib/resize-image'
import { readPaper } from './functions'
import type { PaperReadResult } from './pending-readings'
import type { PaperSuggestion } from './paper-suggestion'

/** What the form tells about the reading of the chosen file. */
export type PaperStatus =
  | { name: 'idle' }
  | { name: 'reading' }
  /** At least one of the name, the date and the category was found. */
  | { name: 'done' }
  | { name: 'nothing' }
  | { name: 'failed' }
  /** The demo sends nothing to AI. */
  | { name: 'demo' }
  | { name: 'limit'; returns: ReturnTime }
  | { name: 'too_large' }

/** A reading that came: what fills in the form, and the reading sealed for saving. */
export interface PaperOutcome {
  suggestion: PaperSuggestion
  sealed: string
}

/** The status a suggestion gives. */
export function paperStatusOf(suggestion: PaperSuggestion): PaperStatus {
  return suggestion.name === null &&
    suggestion.date === null &&
    suggestion.category === null
    ? { name: 'nothing' }
    : { name: 'done' }
}

export function usePaperReading(options: {
  propertyId: string
  /** Called with the outcome of the latest file's reading, once. */
  onOutcome: (outcome: PaperOutcome, file: File) => void
}) {
  const [status, setStatus] = useState<PaperStatus>({ name: 'idle' })
  const sequenceRef = useRef(0)
  // The prepared file of each chosen file: an image is redrawn once, and
  // two redraws need not give the same bytes.
  const preparedRef = useRef(new WeakMap<File, Promise<File>>())
  // The outcome of each file read, applied or not.
  const outcomesRef = useRef(new WeakMap<File, PaperOutcome>())
  // The reading in flight, to follow after the form is saved.
  const inFlightRef = useRef<{ file: File; result: Promise<PaperReadResult> }>(
    undefined,
  )

  /** The file as it is sent: prepared once, however many times it is asked. */
  const prepared = (file: File): Promise<File> => {
    let found = preparedRef.current.get(file)
    if (!found) {
      found = prepareUpload(file)
      preparedRef.current.set(file, found)
    }
    return found
  }

  /** Ends the reading in flight: its answer is dropped when it comes. */
  const drop = () => {
    sequenceRef.current += 1
    inFlightRef.current = undefined
    setStatus({ name: 'idle' })
  }

  const failure = (
    status: Extract<PaperReadResult, { ok: false }>['status'],
  ): PaperReadResult => ({ ok: false, status })

  const run = async (
    file: File,
    allowed: Promise<boolean>,
    mine: number,
  ): Promise<PaperReadResult> => {
    const current = () => mine === sequenceRef.current
    try {
      const mayRead = await allowed
      if (!current()) {
        return failure({ name: 'failed' })
      }
      if (!mayRead) {
        setStatus({ name: 'idle' })
        return failure({ name: 'failed' })
      }
      const upload = await prepared(file)
      if (!current()) {
        return failure({ name: 'failed' })
      }
      if (upload.size > MAX_READING_BYTES) {
        setStatus({ name: 'too_large' })
        return failure({ name: 'too_large' })
      }
      const data = new FormData()
      data.set('propertyId', options.propertyId)
      data.set('kind', 'housing_company')
      data.set('file', upload)
      const result = await readPaper({ data })
      if (!current()) {
        return failure({ name: 'failed' })
      }
      if (result.ok) {
        const outcome = { suggestion: result.suggestion, sealed: result.sealed }
        outcomesRef.current.set(file, outcome)
        setStatus(paperStatusOf(result.suggestion))
        options.onOutcome(outcome, file)
        return { ok: true, sealed: result.sealed }
      }
      if (result.reason === 'reading_limit_reached' && result.availableAt) {
        const limit = {
          name: 'limit',
          returns: returnTime(new Date(result.availableAt), new Date()),
        } as const
        setStatus(limit)
        return failure(limit)
      }
      if (result.reason === 'reading_file_too_large') {
        setStatus({ name: 'too_large' })
        return failure({ name: 'too_large' })
      }
      if (result.reason === 'reading_unavailable') {
        setStatus({ name: 'failed' })
        return failure({ name: 'failed' })
      }
      // Not offered for this flat or not a kind that is read: the form says
      // nothing, and the document is saved without a reading.
      setStatus({ name: 'idle' })
      return failure({ name: 'failed' })
    } catch (error) {
      if (!current()) {
        return failure({ name: 'failed' })
      }
      if (error instanceof ImageProblem) {
        // Saving shows the file's problem.
        setStatus({ name: 'idle' })
        return failure({ name: 'failed' })
      }
      // A lost connection is logged as a warning by clientLog itself.
      clientLog.error('charge_invoice.reading_failed', {}, error)
      const refused: PaperStatus = demoRefusalReason(error)
        ? { name: 'demo' }
        : { name: 'failed' }
      setStatus(refused)
      return failure(refused)
    } finally {
      if (current() && inFlightRef.current?.file === file) {
        inFlightRef.current = undefined
      }
    }
  }

  /**
   * Reads the file once `allowed` answers true: the server refuses a reading
   * until the user's choice to turn it on is stored.
   */
  const read = (file: File, allowed: Promise<boolean>): void => {
    sequenceRef.current += 1
    const mine = sequenceRef.current
    setStatus({ name: 'reading' })
    inFlightRef.current = { file, result: run(file, allowed, mine) }
  }

  return {
    status,
    read,
    /** Shows the status of a reading that has come, after the switch was off. */
    restore: (file: File) => {
      const outcome = outcomesRef.current.get(file)
      if (outcome) {
        setStatus(paperStatusOf(outcome.suggestion))
      }
    },
    drop,
    prepared,
    /** The outcome of the file's reading, if it has come. */
    outcomeOf: (file: File): PaperOutcome | undefined =>
      outcomesRef.current.get(file),
    /** The reading of `file` that is in flight, to follow after saving. */
    inFlight: (file: File): Promise<PaperReadResult> | undefined =>
      inFlightRef.current?.file === file
        ? inFlightRef.current.result
        : undefined,
  }
}
