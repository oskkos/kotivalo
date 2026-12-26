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
import type { ReadingUpload } from '#/features/receipt-reading/reading.server'
import type { ReadingRefusal } from '#/features/receipt-reading/refusals'
import type { SharingRepository } from '#/features/sharing/sharing.repository.server'
import { isoDateInFinland } from '#/lib/dates'
import { MAX_READING_BYTES } from '#/lib/receipt-reading'
import { AiError, type Ai } from '#/server/ai/ai'
import {
  countFirstPage,
  countOtherPages,
  type AllowanceDeps,
} from '#/server/ai/allowance'
import { checkUpload, UploadError } from '#/server/files/upload'
import type { FileStorage } from '#/server/files/storage'
import type { Seal } from '#/server/seal/seal'
import {
  CHARGE_INVOICE_INSTRUCTIONS,
  chargeInvoiceAnswer,
  chargeInvoiceSchema,
  type ChargeInvoiceAnswer,
} from './instructions'
import type { ReadingRepository } from './reading.repository.server'
import {
  cutShort,
  HOUSING_COMPANY_PAGES,
  isAsRead,
  PAPER_TIMEOUT_MS,
} from './pages'
import { toPaperSuggestion, type PaperSuggestion } from './paper-suggestion'
import { hashFile, openSealedReading, sealReading } from './sealed-reading'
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
  readings: Pick<ReadingRepository, 'document' | 'find' | 'store' | 'replace'>
  storage: Pick<FileStorage, 'get'>
  /** `undefined` when AI is off. */
  ai: Ai | undefined
}

export type ReadChargeInvoiceResult =
  | { ok: true; reading: StoredReading; pages: number }
  | {
      ok: false
      reason:
        | ReadingRefusal
        | RecordingRefusal['reason']
        | 'document_not_found'
        | 'charge_invoice_changed'
      /** When the user's own allowance ends, as an ISO instant. */
      availableAt?: string
    }

const refuse = <
  R extends Extract<ReadChargeInvoiceResult, { ok: false }>['reason'],
>(
  reason: R,
) => ({ ok: false, reason }) as const

type Document = NonNullable<
  Awaited<ReturnType<ChargeReadingDeps['readings']['document']>>
>

/**
 * The checks every reading has before it counts or sends anything: the right
 * to record, a document that is a housing company paper of the flat, Plus,
 * the user's choice and AI on. A lease may hold personal identity codes, so
 * only this kind is read.
 */
async function checkReadable(
  deps: ChargeReadingDeps,
  propertyId: string,
  documentId: string,
): Promise<
  | { ok: true; document: Document }
  | Extract<ReadChargeInvoiceResult, { ok: false }>
> {
  const refused = await recordingCheck(
    { userId: deps.userId, sharing: deps.sharing, log: deps.log },
    propertyId,
  )
  if (refused) {
    return refused
  }
  const document = await deps.readings.document(documentId)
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
  return { ok: true, document }
}

/** What the provider read, checked into a reading. */
interface ReadOutcome {
  ok: true
  reading: StoredReading
  /** The checked answer; undefined when the model broke its schema. */
  answer: ChargeInvoiceAnswer | undefined
  pages: number
  maxPages: number
  model: string
}

/**
 * Sends the file to the provider and checks what comes back, for a stored
 * document and for a paper read before it is saved alike. The first page is
 * already counted; the other pages are counted here.
 */
async function readBytes(
  deps: AllowanceDeps,
  ai: Ai,
  ids: { propertyId: string; documentId?: string },
  file: {
    bytes: Uint8Array
    contentType: ReturnType<typeof checkUpload>['contentType']
  },
  maxPages: number,
): Promise<ReadOutcome | Extract<ReadChargeInvoiceResult, { ok: false }>> {
  let read: Awaited<ReturnType<Ai['readDocument']>>
  try {
    read = await ai.readDocument({
      feature: 'charge_invoice',
      file,
      instructions: CHARGE_INVOICE_INSTRUCTIONS,
      schema: chargeInvoiceSchema(),
      maxPages,
      timeoutMs: PAPER_TIMEOUT_MS,
    })
  } catch (error) {
    if (error instanceof AiError) {
      // The provider has logged it with its class.
      return refuse('reading_unavailable')
    }
    throw error
  }
  await countOtherPages(deps, read.pages)
  const pages = Math.floor(read.pages)

  const answer = chargeInvoiceAnswer.safeParse(read.answer)
  if (!answer.success) {
    // The model broke its schema: the document is stored as holding no charges.
    deps.log.warn('charge_invoice.answer_invalid', ids)
  }
  return {
    ok: true,
    reading: answer.success
      ? toStoredReading(answer.data, pages)
      : NOTHING_FOUND,
    answer: answer.success ? answer.data : undefined,
    pages,
    maxPages,
    model: read.model,
  }
}

/** The file's type, or the refusal after logging why. */
function checkFile(
  deps: AllowanceDeps,
  ids: { propertyId: string; documentId?: string },
  bytes: Uint8Array,
): ReturnType<typeof checkUpload> | undefined {
  try {
    return checkUpload(bytes)
  } catch (error) {
    if (!(error instanceof UploadError)) {
      throw error
    }
    deps.log.warn('charge_invoice.refused', { ...ids, problem: error.problem })
    return undefined
  }
}

/**
 * Counts the allowance and reads the document's file from its first pages: as
 * many as the limit allows and the user's allowance has left. Refusals count
 * nothing but the page the allowance counted first.
 */
async function readFile(
  deps: ChargeReadingDeps,
  document: Document,
  ai: Ai,
): Promise<ReadOutcome | Extract<ReadChargeInvoiceResult, { ok: false }>> {
  const { propertyId } = document
  const documentId = document.id
  if (document.size > MAX_READING_BYTES) {
    return refuse('reading_file_too_large')
  }

  const counted = await countFirstPage(deps, propertyId)
  if (!('left' in counted)) {
    return 'availableAt' in counted
      ? { ...refuse('reading_limit_reached'), availableAt: counted.availableAt }
      : refuse('reading_unavailable')
  }
  const maxPages = Math.min(HOUSING_COMPANY_PAGES, counted.left)

  const stored = await deps.storage.get(document.key)
  if (!stored) {
    deps.log.warn('charge_invoice.file_missing', { propertyId, documentId })
    return refuse('document_not_found')
  }
  const bytes = new Uint8Array(await new Response(stored.body).arrayBuffer())
  const file = checkFile(deps, { propertyId, documentId }, bytes)
  if (!file) {
    return refuse('reading_unavailable')
  }
  return readBytes(
    deps,
    ai,
    { propertyId, documentId },
    { bytes, contentType: file.contentType },
    maxPages,
  )
}

/**
 * Reads the document's file, once. Refusals send nothing and count nothing; a
 * document with a reading returns it as it is.
 */
export async function readChargeInvoice(
  deps: ChargeReadingDeps,
  request: { propertyId: string; documentId: string },
): Promise<ReadChargeInvoiceResult> {
  const { propertyId, documentId } = request
  const checked = await checkReadable(deps, propertyId, documentId)
  if (!checked.ok) {
    return checked
  }
  const existing = await deps.readings.find(documentId)
  if (existing) {
    return { ok: true, reading: existing.reading, pages: existing.pages }
  }
  const { ai } = deps
  if (!ai) {
    return refuse('reading_unavailable')
  }
  const read = await readFile(deps, checked.document, ai)
  if (!read.ok) {
    return read
  }
  const { reading, pages } = read
  const wasStored = await deps.readings.store(
    documentId,
    propertyId,
    reading,
    pages,
    read.maxPages,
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
  deps.log.info('charge_invoice.read', {
    propertyId,
    documentId,
    pages,
    category: reading.category,
  })
  return { ok: true, reading, pages }
}

/**
 * Reads the file again after the allowance cut the first reading short
 * (openspec: charge-invoice-reading, "Reading a housing company paper
 * again"). A reading the allowance didn't cut comes back as it is, nothing
 * sent or counted; one that has been corrected or has created a charge is
 * refused, and so is one that changed while the file was read.
 */
export async function rereadChargeInvoice(
  deps: ChargeReadingDeps,
  request: { propertyId: string; documentId: string },
): Promise<ReadChargeInvoiceResult> {
  const { propertyId, documentId } = request
  const checked = await checkReadable(deps, propertyId, documentId)
  if (!checked.ok) {
    return checked
  }
  const existing = await deps.readings.find(documentId)
  if (!existing) {
    return readChargeInvoice(deps, request)
  }
  if (!cutShort(existing)) {
    return { ok: true, reading: existing.reading, pages: existing.pages }
  }
  if (!isAsRead(existing)) {
    return refuse('charge_invoice_changed')
  }
  const { ai } = deps
  if (!ai) {
    return refuse('reading_unavailable')
  }
  const read = await readFile(deps, checked.document, ai)
  if (!read.ok) {
    return read
  }
  const { reading, pages } = read
  const replaced = await deps.readings.replace(
    documentId,
    existing.updatedAt,
    reading,
    pages,
    read.maxPages,
    read.model,
    deps.now(),
  )
  if (!replaced) {
    return refuse('charge_invoice_changed')
  }
  deps.log.info('charge_invoice.read', {
    propertyId,
    documentId,
    pages,
    category: reading.category,
    again: true,
  })
  return { ok: true, reading, pages }
}

/** What `readPaper` needs: what a reading needs, and the seal. */
export interface PaperReadingDeps extends AllowanceDeps {
  sharing: Pick<SharingRepository, 'recordingAccess'>
  plans: Pick<PlanRepository, 'isCovered'>
  choice: Pick<ReadingChoiceRepository, 'isOn'>
  /** `undefined` when AI is off. */
  ai: Ai | undefined
  seal: Seal
}

export type ReadPaperResult =
  | {
      ok: true
      /** What fills in the form; each part may be none. */
      suggestion: PaperSuggestion
      /** The reading, sealed for the browser to send with the document. */
      sealed: string
    }
  | Extract<ReadChargeInvoiceResult, { ok: false }>

/**
 * Reads a housing company paper's file before there is a document
 * (openspec: read-paper-on-file-choice, design decision 3). Nothing is
 * stored: the reading goes back sealed. The checks are a receipt's, in the
 * same order, and a refusal sends nothing and counts nothing but the page the
 * allowance counted first.
 */
export async function readPaper(
  deps: PaperReadingDeps,
  request: { propertyId: string; kind: string; upload: ReadingUpload },
): Promise<ReadPaperResult> {
  const { propertyId, upload } = request
  const refused = await recordingCheck(
    { userId: deps.userId, sharing: deps.sharing, log: deps.log },
    propertyId,
  )
  if (refused) {
    return refused
  }
  // A lease or another document may hold personal identity codes.
  if (request.kind !== 'housing_company') {
    return refuse('document_not_found')
  }
  if (
    !(await deps.plans.isCovered(propertyId)) ||
    !(await deps.choice.isOn(deps.userId))
  ) {
    return refuse('reading_not_available')
  }
  const { ai } = deps
  if (!ai) {
    return refuse('reading_unavailable')
  }
  if (upload.size > MAX_READING_BYTES) {
    return refuse('reading_file_too_large')
  }
  const bytes = new Uint8Array(await upload.bytes())
  const file = checkFile(deps, { propertyId }, bytes)
  if (!file) {
    return refuse('reading_unavailable')
  }

  const counted = await countFirstPage(deps, propertyId)
  if (!('left' in counted)) {
    return 'availableAt' in counted
      ? { ...refuse('reading_limit_reached'), availableAt: counted.availableAt }
      : refuse('reading_unavailable')
  }
  const read = await readBytes(
    deps,
    ai,
    { propertyId },
    { bytes, contentType: file.contentType },
    Math.min(HOUSING_COMPANY_PAGES, counted.left),
  )
  if (!read.ok) {
    return read
  }
  const now = deps.now()
  deps.log.info('charge_invoice.read', {
    propertyId,
    pages: read.pages,
    category: read.reading.category,
  })
  return {
    ok: true,
    suggestion: read.answer
      ? toPaperSuggestion(read.answer, isoDateInFinland(now))
      : { name: null, date: null, category: null },
    sealed: await sealReading(
      deps.seal,
      {
        userId: deps.userId,
        propertyId,
        file: await hashFile(bytes),
        reading: read.reading,
        pages: read.pages,
        pagesAsked: read.maxPages,
        model: read.model,
      },
      now,
    ),
  }
}

/** What storing a sealed reading needs. */
export interface StoreSealedDeps {
  userId: string
  seal: Seal
  readings: Pick<ReadingRepository, 'store'>
  log: ChargeReadingDeps['log']
  now: () => Date
}

/**
 * Stores a reading the browser sends back, when the server made it itself,
 * for this user and flat, from exactly this file, at most 24 hours ago, and
 * the document has no reading yet (design decision 3). Nothing is sent to the
 * provider and nothing is counted. A reading that fails a check is logged at
 * `warn` with the problem and no value from it; the caller decides what that
 * means for the document. Returns whether it stored.
 */
export async function storeSealedReading(
  deps: StoreSealedDeps,
  request: {
    propertyId: string
    documentId: string
    sealed: string
    bytes: Uint8Array<ArrayBuffer>
    fillCategory: boolean
  },
): Promise<boolean> {
  const { propertyId, documentId } = request
  const now = deps.now()
  const opened = await openSealedReading(
    deps.seal,
    request.sealed,
    {
      userId: deps.userId,
      propertyId,
      file: await hashFile(request.bytes),
    },
    now,
  )
  if (!opened.ok) {
    deps.log.warn('charge_invoice.reading_refused', {
      propertyId,
      documentId,
      problem: opened.problem,
    })
    return false
  }
  const { reading, pages, pagesAsked, model } = opened.reading
  const stored = await deps.readings.store(
    documentId,
    propertyId,
    reading,
    pages,
    pagesAsked,
    model,
    now,
    request.fillCategory,
  )
  if (!stored) {
    // Not a housing company paper of the flat, or it has a reading already.
    deps.log.warn('charge_invoice.reading_refused', {
      propertyId,
      documentId,
      problem: 'not_stored',
    })
    return false
  }
  deps.log.info('charge_invoice.reading_stored', {
    propertyId,
    documentId,
    pages,
    category: reading.category,
  })
  return true
}

/** What `attachReading` needs. */
export interface AttachReadingDeps extends StoreSealedDeps {
  sharing: Pick<SharingRepository, 'recordingAccess'>
  readings: Pick<ReadingRepository, 'document' | 'find' | 'store'>
  storage: Pick<FileStorage, 'get'>
}

export type AttachReadingResult =
  /**
   * `stored`: not when the reading was refused or another one came first.
   * `hasReading`: the document has one, this or the one that came first.
   */
  | { ok: true; stored: boolean; hasReading: boolean }
  | Extract<ReadChargeInvoiceResult, { ok: false }>

/**
 * Stores a reading that came after its document was saved (design decisions
 * 3 and 7). It hashes the stored file, which is at most 2 MB because larger
 * ones are never read, and checks the right to record and the kind. Plus, the
 * user's choice and the allowance were checked when the file was read. An
 * empty category is filled in from the reading. A document that already has a
 * reading keeps it, and that is not a failure.
 */
export async function attachReading(
  deps: AttachReadingDeps,
  request: { propertyId: string; documentId: string; sealed: string },
): Promise<AttachReadingResult> {
  const { propertyId, documentId } = request
  const refused = await recordingCheck(
    { userId: deps.userId, sharing: deps.sharing, log: deps.log },
    propertyId,
  )
  if (refused) {
    return refused
  }
  const document = await deps.readings.document(documentId)
  if (
    document?.propertyId !== propertyId ||
    document.kind !== 'housing_company'
  ) {
    return refuse('document_not_found')
  }
  if (document.size > MAX_READING_BYTES) {
    deps.log.warn('charge_invoice.reading_refused', {
      propertyId,
      documentId,
      problem: 'too_large',
    })
    return refuse('reading_unavailable')
  }
  const stored = await deps.storage.get(document.key)
  if (!stored) {
    deps.log.warn('charge_invoice.file_missing', { propertyId, documentId })
    return refuse('document_not_found')
  }
  const bytes = new Uint8Array(await new Response(stored.body).arrayBuffer())
  const isStored = await storeSealedReading(deps, {
    propertyId,
    documentId,
    sealed: request.sealed,
    bytes,
    fillCategory: true,
  })
  return {
    ok: true,
    stored: isStored,
    // Another tab or device may have stored one first: the card shows that one.
    hasReading:
      isStored || (await deps.readings.find(documentId)) !== undefined,
  }
}
