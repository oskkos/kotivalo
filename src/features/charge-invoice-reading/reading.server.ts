// Reading a charge invoice: the logic behind `readChargeInvoice` in
// functions.ts, with its dependencies passed in so Workers tests can drive it
// (openspec: charge-invoice-reading, design decision 5). The document's stored
// file is sent to the provider once; what comes back is checked into a stored
// reading and nothing changes in the flat until its suggestion is accepted.
import type { PlanRepository } from '#/features/plus/plan.repository.server'
import {
  recordingCheck,
  type RecordingRefusal,
} from '#/features/plus/recording.server'
import type { ReadingChoiceRepository } from '#/features/receipt-reading/reading-choice.repository.server'
import type { ReadingRefusal } from '#/features/receipt-reading/refusals'
import type { SharingRepository } from '#/features/sharing/sharing.repository.server'
import { MAX_READING_BYTES } from '#/lib/receipt-reading'
import { AiError, type Ai } from '#/server/ai/ai'
import {
  countFirstPage,
  countOtherPages,
  type AllowanceDeps,
} from '#/server/ai/allowance'
import { checkUpload, UploadError } from '#/server/files/upload'
import type { FileStorage } from '#/server/files/storage'
import {
  CHARGE_INVOICE_INSTRUCTIONS,
  chargeInvoiceAnswer,
  chargeInvoiceSchema,
} from './instructions'
import type { ReadingRepository } from './reading.repository.server'
import {
  NOTHING_FOUND,
  toStoredReading,
  type StoredReading,
} from './stored-reading'

export interface ChargeReadingDeps extends AllowanceDeps {
  sharing: Pick<SharingRepository, 'recordingAccess'>
  plans: Pick<PlanRepository, 'isCovered'>
  /** The user's own choice to have their documents read. */
  choice: Pick<ReadingChoiceRepository, 'isOn'>
  readings: Pick<ReadingRepository, 'document' | 'find' | 'store'>
  storage: Pick<FileStorage, 'get'>
  /** `undefined` when AI is off. */
  ai: Ai | undefined
}

export type ReadChargeInvoiceResult =
  | { ok: true; reading: StoredReading; pages: number }
  | {
      ok: false
      reason: ReadingRefusal | RecordingRefusal['reason'] | 'document_not_found'
      /** When the user's own allowance ends, as an ISO instant. */
      availableAt?: string
    }

/** For now four pages, as before; the housing company papers' limit follows. */
const CHARGE_INVOICE_PAGES = 4

const refuse = <
  R extends Extract<ReadChargeInvoiceResult, { ok: false }>['reason'],
>(
  reason: R,
) => ({ ok: false, reason }) as const

/**
 * Reads the document's file, once. Refusals send nothing and count nothing; a
 * document with a reading returns it as it is.
 */
export async function readChargeInvoice(
  deps: ChargeReadingDeps,
  request: { propertyId: string; documentId: string },
): Promise<ReadChargeInvoiceResult> {
  const { propertyId, documentId } = request
  const refused = await recordingCheck(
    { userId: deps.userId, sharing: deps.sharing, log: deps.log },
    propertyId,
  )
  if (refused) {
    return refused
  }
  const document = await deps.readings.document(documentId)
  // A lease may hold personal identity codes, so only this kind is read.
  if (
    document?.propertyId !== propertyId ||
    document.kind !== 'housing_company'
  ) {
    return refuse('document_not_found')
  }
  if (
    !(await deps.plans.isCovered(propertyId)) ||
    !(await deps.choice.isOn(deps.userId))
  ) {
    return refuse('reading_not_available')
  }
  if (!deps.ai) {
    return refuse('reading_unavailable')
  }
  const existing = await deps.readings.find(documentId)
  if (existing) {
    return { ok: true, reading: existing.reading, pages: existing.pages }
  }
  if (document.size > MAX_READING_BYTES) {
    return refuse('reading_file_too_large')
  }

  const counted = await countFirstPage(deps, propertyId)
  if (!('left' in counted)) {
    return 'availableAt' in counted
      ? { ...refuse('reading_limit_reached'), availableAt: counted.availableAt }
      : refuse('reading_unavailable')
  }
  const maxPages = Math.min(CHARGE_INVOICE_PAGES, counted.left)

  const stored = await deps.storage.get(document.key)
  if (!stored) {
    deps.log.warn('charge_invoice.file_missing', { propertyId, documentId })
    return refuse('document_not_found')
  }
  const bytes = new Uint8Array(await new Response(stored.body).arrayBuffer())
  let file: ReturnType<typeof checkUpload>
  try {
    file = checkUpload(bytes)
  } catch (error) {
    if (!(error instanceof UploadError)) {
      throw error
    }
    deps.log.warn('charge_invoice.refused', {
      propertyId,
      documentId,
      problem: error.problem,
    })
    return refuse('reading_unavailable')
  }

  let read: Awaited<ReturnType<Ai['readDocument']>>
  try {
    read = await deps.ai.readDocument({
      feature: 'charge_invoice',
      file: { bytes, contentType: file.contentType },
      instructions: CHARGE_INVOICE_INSTRUCTIONS,
      schema: chargeInvoiceSchema(),
      maxPages,
    })
  } catch (error) {
    if (error instanceof AiError) {
      // The provider has logged it with its class.
      return refuse('reading_unavailable')
    }
    throw error
  }
  await countOtherPages(deps, read.pages)

  const answer = chargeInvoiceAnswer.safeParse(read.answer)
  if (!answer.success) {
    // The model broke its schema: the document is stored as holding no charges.
    deps.log.warn('charge_invoice.answer_invalid', { propertyId, documentId })
  }
  const reading = answer.success ? toStoredReading(answer.data) : NOTHING_FOUND
  const pages = Math.floor(read.pages)
  const wasStored = await deps.readings.store(
    documentId,
    propertyId,
    reading,
    pages,
    maxPages,
    read.model,
    deps.now(),
  )
  if (!wasStored) {
    // Another reading of the document finished first: its reading wins.
    const first = await deps.readings.find(documentId)
    if (first) {
      return { ok: true, reading: first.reading, pages: first.pages }
    }
    return refuse('document_not_found')
  }
  deps.log.info('charge_invoice.read', { propertyId, documentId, pages })
  return { ok: true, reading, pages }
}
