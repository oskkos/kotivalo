// Entries and their receipts: the logic behind the server functions in
// functions.ts, with its dependencies passed in so Workers tests can drive it
// (openspec: transactions). A receipt is checked and stored before the
// database write and deleted again if that write doesn't apply, so a refused
// or failed save leaves no file behind (design.md, "The receipt is uploaded
// with the save").
import type { ChangeRepository } from '#/features/change-history/change.repository.server'
import {
  recordChange,
  type ChangeNotifier,
} from '#/features/change-history/record.server'
import type { OwnershipRepository } from '#/features/ownership/ownership.repository.server'
import type { Property } from '#/features/properties/property'
import type { PropertyRepository } from '#/features/properties/property.repository.server'
import type { PlanRepository } from '#/features/plus/plan.repository.server'
import type { ReadingChoiceRepository } from '#/features/receipt-reading/reading-choice.repository.server'
import type { SharingRepository } from '#/features/sharing/sharing.repository.server'
import { isoDateInFinland, type IsoDate } from '#/lib/dates'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import type { PropertyRole } from '#/server/db/schema'
import { deleteStoredFiles } from '#/server/files/delete'
import { newFileKey, type FileStorage } from '#/server/files/storage'
import { uploadFilename, withStoredFile } from '#/server/files/stored'
import { checkUpload, UploadError } from '#/server/files/upload'
import { missed, recordOnFlat } from '#/features/plus/recording.server'
import type { Logger } from '#/server/log/log'
import { validateTransactionDate } from './rules'
import type {
  ReceiptFields,
  TransactionDetails,
  TransactionFields,
  TransactionRepository,
  TransactionRow,
  YearEntry,
} from './transaction.repository.server'

export interface TransactionDeps {
  /** The signed-in user. */
  userId: string
  transactions: TransactionRepository
  properties: PropertyRepository
  ownership: OwnershipRepository
  sharing: SharingRepository
  storage: FileStorage
  log: Logger
  changes: ChangeRepository
  /** Tells the others of a recorded change (openspec: change-notifications). */
  notify: ChangeNotifier
  now: () => Date
}

/** What the new entry form's options need besides the entries' own. */
export interface NewTransactionOptionsDeps extends TransactionDeps {
  plans: Pick<PlanRepository, 'isCovered'>
  /** Receipts can be read: an AI provider is on (openspec: ai-services). */
  aiOn: boolean
  /** Whether the user has receipt reading on (openspec: receipt-reading). */
  readingChoice: Pick<ReadingChoiceRepository, 'isOn'>
}

/** A receipt file as it arrived. */
export interface Upload {
  bytes: Uint8Array
  /** The browser's file name. */
  filename: string
}

export type ReceiptUpdate =
  | { action: 'keep' }
  | { action: 'remove' }
  | { action: 'replace'; upload: Upload }

interface Failure<R extends FieldReason | AlertReason = AlertReason> {
  ok: false
  reason: R
}

const notFound = {
  ok: false,
  reason: 'property_not_found',
} as const satisfies Failure
const ownerOnly = {
  ok: false,
  reason: 'sharing_owner_only',
} as const satisfies Failure
const entryNotFound = {
  ok: false,
  reason: 'transaction_not_found',
} as const satisfies Failure

async function ownershipStart(
  deps: TransactionDeps,
  propertyId: string,
): Promise<IsoDate | undefined> {
  const { periods } = await deps.ownership.history(propertyId)
  return periods.at(-1)?.validFrom
}

async function dateProblem(
  deps: TransactionDeps,
  propertyId: string,
  date: IsoDate,
): Promise<Failure<FieldReason> | undefined> {
  const start = await ownershipStart(deps, propertyId)
  const problem = validateTransactionDate(date, {
    today: isoDateInFinland(deps.now()),
    ownershipStart: start ?? date,
  })
  return problem ? { ok: false, reason: problem } : undefined
}

/**
 * Checks and stores a receipt file. Returns its fields, or why it was
 * refused; nothing is stored then.
 */
async function storeReceipt(
  deps: TransactionDeps,
  propertyId: string,
  upload: Upload,
  replacing?: string,
): Promise<
  { ok: true; receipt: ReceiptFields } | Failure<FieldReason | AlertReason>
> {
  let checked: ReturnType<typeof checkUpload>
  try {
    checked = checkUpload(upload.bytes)
  } catch (error) {
    if (!(error instanceof UploadError)) {
      throw error
    }
    deps.log.warn('transaction.receipt_refused', {
      propertyId,
      problem: error.problem,
    })
    return {
      ok: false,
      reason:
        error.problem === 'too_large'
          ? 'receipt_too_large'
          : 'receipt_unsupported_type',
    }
  }
  // A first check, so a full quota stores no file; the write checks again.
  // A replaced receipt doesn't count, as in the write.
  if (
    !(await deps.transactions.quotaAllows(
      deps.userId,
      propertyId,
      checked.size,
      replacing,
    ))
  ) {
    return quotaFull(deps, propertyId)
  }
  const key = newFileKey('receipts')
  await deps.storage.put(key, upload.bytes, checked.contentType)
  return {
    ok: true,
    receipt: {
      key,
      contentType: checked.contentType,
      size: checked.size,
      filename: uploadFilename(upload.filename, checked.contentType, 'receipt'),
    },
  }
}

function quotaFull(
  deps: TransactionDeps,
  propertyId: string,
): Failure<'storage_quota_full'> {
  deps.log.warn('transaction.quota_exceeded', { propertyId })
  return { ok: false, reason: 'storage_quota_full' }
}

/** Deletes stored files; a failure leaves an orphan and is logged. */
function deleteFiles(
  deps: TransactionDeps,
  keys: readonly string[],
): Promise<void> {
  return deleteStoredFiles(
    deps.storage,
    deps.log,
    keys,
    'transaction.receipt_delete_failed',
  )
}

/** An entry in a year's list. */
export interface ListedEntry extends YearEntry {
  /** Whether the signed-in user logged it ("You"). */
  loggedByYou: boolean
}

export interface TransactionsView {
  role: PropertyRole
  /** A member with recording rights (openspec: sharing). */
  recording: boolean
  /** The user may add, edit and delete entries (openspec: plus). */
  canRecord: boolean
  property: Property
  year: number
  /** The current year, the year shown and the years with entries, newest first. */
  years: number[]
  /** The year's entries, newest first. */
  entries: ListedEntry[]
  /** In cents. */
  totals: { income: number; expense: number }
}

/** Sums a year's entries by type. */
export function totalsOf(
  entries: readonly Pick<TransactionRow, 'type' | 'amount'>[],
): TransactionsView['totals'] {
  const totals = { income: 0, expense: 0 }
  for (const entry of entries) {
    totals[entry.type] += entry.amount
  }
  return totals
}

export async function getTransactions(
  deps: TransactionDeps,
  propertyId: string,
  requestedYear: number | undefined,
): Promise<({ ok: true } & TransactionsView) | typeof notFound> {
  const [access, property] = await Promise.all([
    deps.sharing.recordingAccess(deps.userId, propertyId),
    deps.properties.findForUser(deps.userId, propertyId),
  ])
  if (!access || !property) {
    return notFound
  }
  const { role, recording, canRecord } = access
  const currentYear = Number(isoDateInFinland(deps.now()).slice(0, 4))
  const year = requestedYear ?? currentYear
  const [entries, withEntries] = await Promise.all([
    deps.transactions.forPropertyYear(propertyId, year),
    deps.transactions.years(propertyId),
  ])
  // The year shown is always among them, also once its last entry is gone.
  const years = [...new Set([currentYear, year, ...withEntries])].sort(
    (a, b) => b - a,
  )
  return {
    ok: true,
    role,
    recording,
    canRecord,
    property,
    year,
    years,
    entries: entries.map((entry) => ({
      ...entry,
      loggedByYou: entry.createdBy.id === deps.userId,
    })),
    totals: totalsOf(entries),
  }
}

/** The water charge categories a new charge or fee warns about. */
export const WATER_CATEGORIES = ['water_charge', 'tenant_water_charge'] as const

/**
 * The flat's entries of a water category from a date on, for the warning the
 * usage charge and tenant fee forms show (openspec: "Water charge entries are
 * warned about"). For everyone with access.
 */
export async function getEntriesSince(
  deps: TransactionDeps,
  propertyId: string,
  category: (typeof WATER_CATEGORIES)[number],
  from: IsoDate,
): Promise<{ ok: true; count: number; total: number } | typeof notFound> {
  if ((await deps.sharing.roleOf(deps.userId, propertyId)) === undefined) {
    return notFound
  }
  const found = await deps.transactions.categoryTotalSince(
    propertyId,
    category,
    from,
  )
  return { ok: true, ...found }
}

export async function getTransaction(
  deps: TransactionDeps,
  propertyId: string,
  transactionId: string,
): Promise<
  | {
      ok: true
      role: PropertyRole
      /** A member with recording rights (openspec: sharing). */
      recording: boolean
      /** The user may edit and delete the entry (openspec: plus). */
      canRecord: boolean
      property: Property
      entry: TransactionDetails
      /** Whether the signed-in user logged it ("You"). */
      loggedByYou: boolean
      /** Today in Finland, for the edit form's date check. */
      today: IsoDate
    }
  | typeof notFound
  | typeof entryNotFound
> {
  const [access, property, entry] = await Promise.all([
    deps.sharing.recordingAccess(deps.userId, propertyId),
    deps.properties.findForUser(deps.userId, propertyId),
    deps.transactions.get(transactionId),
  ])
  if (!access || !property) {
    return notFound
  }
  if (entry?.propertyId !== propertyId) {
    return entryNotFound
  }
  return {
    ok: true,
    role: access.role,
    recording: access.recording,
    canRecord: access.canRecord,
    property,
    entry,
    loggedByYou: entry.createdBy.id === deps.userId,
    today: isoDateInFinland(deps.now()),
  }
}

/**
 * The flats the user may log entries for, and whether they have any. With
 * `propertyId` (a flat's own Entries page), that flat as `fixed` if the user
 * owns it, archived or not: archiving leaves a flat out of the choice only.
 */
export async function getNewTransactionOptions(
  deps: NewTransactionOptionsDeps,
  propertyId?: string,
): Promise<{
  ok: true
  /** Owned flats, unsorted: the page sorts them in the user's language. */
  owned: Property[]
  /** The flat of `propertyId`, when the user owns it; else null. */
  fixed: Property | null
  hasFlats: boolean
  /** Whether the user owns a flat they have archived. */
  ownsArchived: boolean
  /**
   * The user owns flats they haven't archived, and every one is read-only
   * for them (openspec: plus).
   */
  ownsReadOnly: boolean
  /**
   * The user is a member with recording rights on a flat that is read-only
   * for its owners (openspec: plus).
   */
  recordsReadOnly: boolean
  /**
   * The ids of the offered flats some Plus covers, where a receipt is read
   * (openspec: receipt-reading); empty when AI is off.
   */
  readable: string[]
  /** Reading receipts is on, so the card may tell about it. */
  aiOn: boolean
  /** The user's own choice to have their receipts read. */
  readingOn: boolean
  today: IsoDate
}> {
  const [flats, fixed, readingOn] = await Promise.all([
    deps.properties.listForUser(deps.userId),
    propertyId === undefined ? null : ownedFlat(deps, propertyId),
    deps.readingChoice.isOn(deps.userId),
  ])
  const access = await Promise.all(
    flats.map((flat) => deps.sharing.recordingAccess(deps.userId, flat.id)),
  )
  const ownsAny = access.some((a) => a?.role === 'owner')
  // Only the flats the user can record on: a read-only flat is not offered.
  const owned = flats.filter((_, i) => access[i]?.canRecord === true)
  const offered = [
    ...new Set([...owned.map((flat) => flat.id), ...(fixed ? [fixed.id] : [])]),
  ]
  const readable = deps.aiOn
    ? (
        await Promise.all(
          offered.map(async (id) =>
            (await deps.plans.isCovered(id)) ? id : null,
          ),
        )
      ).filter((id) => id !== null)
    : []
  return {
    ok: true,
    owned,
    fixed,
    readable,
    aiOn: deps.aiOn,
    readingOn,
    hasFlats: flats.length > 0,
    ownsReadOnly: ownsAny && owned.length === 0 && fixed === null,
    recordsReadOnly: access.some(
      (a) => a?.role === 'member' && a.recording && !a.canRecord,
    ),
    // Asked only when there is nothing to offer: it explains why.
    ownsArchived:
      !ownsAny &&
      owned.length === 0 &&
      fixed === null &&
      (await ownsArchivedFlat(deps)),
    today: isoDateInFinland(deps.now()),
  }
}

async function ownsArchivedFlat(deps: TransactionDeps): Promise<boolean> {
  const archived = await deps.properties.listArchivedForUser(deps.userId)
  const roles = await Promise.all(
    archived.map((flat) => deps.sharing.roleOf(deps.userId, flat.id)),
  )
  return roles.includes('owner')
}

/**
 * The flat, archived or not, if the user owns it and can record on it; else
 * null.
 */
async function ownedFlat(
  deps: TransactionDeps,
  propertyId: string,
): Promise<Property | null> {
  const [access, found] = await Promise.all([
    deps.sharing.recordingAccess(deps.userId, propertyId),
    deps.properties.findForUser(deps.userId, propertyId),
  ])
  return access?.canRecord && found ? found : null
}

export async function createTransaction(
  deps: TransactionDeps,
  propertyId: string,
  fields: TransactionFields,
  upload: Upload | null,
): Promise<
  { ok: true; transactionId: string } | Failure<FieldReason | AlertReason>
> {
  return recordOnFlat(deps, propertyId, async () => {
    const problem = await dateProblem(deps, propertyId, fields.date)
    if (problem) {
      return problem
    }
    let receipt: ReceiptFields | null = null
    if (upload) {
      const stored = await storeReceipt(deps, propertyId, upload)
      if (!stored.ok) {
        return stored
      }
      receipt = stored.receipt
    }
    const id = await withStoredFile(
      deps,
      'transaction.receipt_delete_failed',
      receipt?.key,
      () =>
        deps.transactions.create(
          deps.userId,
          propertyId,
          fields,
          receipt,
          deps.now(),
        ),
      (created) => created !== null,
    )
    if (id === null) {
      return missed(() => (receipt ? quotaFull(deps, propertyId) : ownerOnly))
    }
    await recordChange(deps, 'transaction.created', {
      subjectId: id,
      propertyId,
      transactionId: id,
      type: fields.type,
      category: fields.category,
      hasReceipt: receipt !== null,
    })
    return { ok: true as const, transactionId: id }
  })
}

export async function updateTransaction(
  deps: TransactionDeps,
  propertyId: string,
  transactionId: string,
  fields: TransactionFields,
  update: ReceiptUpdate,
): Promise<{ ok: true } | Failure<FieldReason | AlertReason>> {
  return recordOnFlat(deps, propertyId, async () => {
    const existing = await deps.transactions.get(transactionId)
    if (existing?.propertyId !== propertyId) {
      return entryNotFound
    }
    const problem = await dateProblem(deps, propertyId, fields.date)
    if (problem) {
      return problem
    }
    let receipt: ReceiptFields | undefined
    if (update.action === 'replace') {
      const stored = await storeReceipt(
        deps,
        propertyId,
        update.upload,
        transactionId,
      )
      if (!stored.ok) {
        return stored
      }
      receipt = stored.receipt
    }
    const result = await withStoredFile(
      deps,
      'transaction.receipt_delete_failed',
      receipt?.key,
      () =>
        deps.transactions.update(
          deps.userId,
          propertyId,
          transactionId,
          fields,
          receipt
            ? { kind: 'replace', receipt }
            : update.action === 'remove'
              ? { kind: 'remove' }
              : { kind: 'keep' },
          deps.now(),
        ),
      (updated) => updated.applied,
    )
    if (!result.applied) {
      return missed(async () => {
        const stillThere =
          receipt !== undefined &&
          (await deps.transactions.get(transactionId))?.propertyId ===
            propertyId
        return stillThere ? quotaFull(deps, propertyId) : entryNotFound
      })
    }
    await deleteFiles(deps, result.removedKeys)
    const hadReceipt = existing.receipt !== null
    await recordChange(deps, 'transaction.updated', {
      subjectId: transactionId,
      propertyId,
      transactionId,
      receiptChange:
        update.action === 'keep'
          ? 'none'
          : update.action === 'remove'
            ? hadReceipt
              ? 'removed'
              : 'none'
            : hadReceipt
              ? 'replaced'
              : 'added',
    })
    return { ok: true as const }
  })
}

export async function deleteTransaction(
  deps: TransactionDeps,
  propertyId: string,
  transactionId: string,
): Promise<{ ok: true } | Failure> {
  return recordOnFlat(deps, propertyId, async () => {
    const result = await deps.transactions.delete(
      deps.userId,
      propertyId,
      transactionId,
    )
    if (!result.applied) {
      return missed(entryNotFound)
    }
    await deleteFiles(deps, result.removedKeys)
    await recordChange(deps, 'transaction.deleted', {
      subjectId: transactionId,
      propertyId,
      transactionId,
    })
    return { ok: true as const }
  })
}
