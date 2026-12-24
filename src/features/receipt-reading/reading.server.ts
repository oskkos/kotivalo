// Reading a receipt: the logic behind `readReceipt` in functions.ts, with its
// dependencies passed in so Workers tests can drive it (openspec:
// receipt-reading, design decision 6). The file is sent to the provider and
// never stored; the answer is turned into a suggestion the form checks again.
import {
  recordingCheck,
  type RecordingRefusal,
} from '#/features/plus/recording.server'
import type { PlanRepository } from '#/features/plus/plan.repository.server'
import type { OwnershipRepository } from '#/features/ownership/ownership.repository.server'
import type { SharingRepository } from '#/features/sharing/sharing.repository.server'
import type { ReadingChoiceRepository } from './reading-choice.repository.server'
import { isoDateInFinland } from '#/lib/dates'
import { AI_PAGES_PER_DAY, MAX_READING_BYTES } from '#/lib/receipt-reading'
import type { Locale } from '#/paraglide/runtime.js'
import { AiError, type Ai } from '#/server/ai/ai'
import { checkUpload, UploadError } from '#/server/files/upload'
import type { Logger } from '#/server/log/log'
import type { LimitResult, LimitRule } from '#/server/platform/limits.server'
import {
  receiptAnswer,
  receiptInstructions,
  receiptSchema,
} from './instructions'
import type { ReadingRefusal } from './refusals'
import { toSuggestion, type Suggestion } from './suggestion'

/** One window for the allowance: 24 hours from a user's first counted page. */
const ALLOWANCE_WINDOW_SECONDS = 86_400

/** Pages all users together may have read in a window. */
export const AI_PAGES_ALL_PER_DAY = 3000

/** The key and rule of one user's allowance. */
export const userAllowance = (
  userId: string,
): { key: string; rule: LimitRule } => ({
  key: `ai:user:${userId}`,
  rule: { windowSeconds: ALLOWANCE_WINDOW_SECONDS, max: AI_PAGES_PER_DAY },
})

/** The key and rule of the cap of all users. */
export const sharedAllowance: { key: string; rule: LimitRule } = {
  key: 'ai:all',
  rule: { windowSeconds: ALLOWANCE_WINDOW_SECONDS, max: AI_PAGES_ALL_PER_DAY },
}

export interface ReadingDeps {
  /** The signed-in user. */
  userId: string
  sharing: Pick<SharingRepository, 'recordingAccess'>
  ownership: Pick<OwnershipRepository, 'history'>
  plans: Pick<PlanRepository, 'isCovered'>
  /** The user's own choice to have their receipts read. */
  choice: Pick<ReadingChoiceRepository, 'isOn'>
  /** `undefined` when AI is off. */
  ai: Ai | undefined
  /** Counts `amount` pages against a key (`consumeLimit`). */
  consumeLimit: (
    key: string,
    rule: LimitRule,
    amount?: number,
  ) => Promise<LimitResult>
  log: Logger
  now: () => Date
  /** The request's language: the description is asked for in it. */
  locale: Locale
}

export type ReadReceiptResult =
  | { ok: true; suggestion: Suggestion }
  | {
      ok: false
      reason:
        ReadingRefusal | RecordingRefusal['reason'] | 'receipt_unsupported_type'
      /** When the user's own allowance ends, as an ISO instant. */
      availableAt?: string
    }

const refuse = <R extends Extract<ReadReceiptResult, { ok: false }>['reason']>(
  reason: R,
) => ({ ok: false, reason }) as const

/** Before the first ownership period every date is too early. */
const NO_OWNERSHIP = '1900-01-01'

/** What a failed answer counts as: a receipt with nothing found on it. */
const NOTHING_FOUND: Suggestion = {
  kind: 'receipt',
  amount: null,
  date: null,
  category: null,
  note: null,
}

/**
 * The allowance's two counters, in order: the user's own first, so a user over
 * their allowance doesn't use up the shared one. One page is counted before
 * the call, because a PDF's length is known only from the answer.
 */
async function countFirstPage(
  deps: ReadingDeps,
  propertyId: string,
): Promise<ReturnType<typeof refuse> | { availableAt: string } | undefined> {
  const own = userAllowance(deps.userId)
  const mine = await deps.consumeLimit(own.key, own.rule, 1)
  if (!mine.allowed) {
    deps.log.warn('ai.allowance_reached', { userId: deps.userId, propertyId })
    return {
      availableAt: new Date(
        deps.now().getTime() + mine.retryAfterSeconds * 1000,
      ).toISOString(),
    }
  }
  const all = await deps.consumeLimit(
    sharedAllowance.key,
    sharedAllowance.rule,
    1,
  )
  if (!all.allowed) {
    deps.log.error('ai.allowance_exhausted', { propertyId })
    return refuse('reading_unavailable')
  }
  return undefined
}

/** The pages beyond the first that the provider read, counted without refusing. */
async function countOtherPages(
  deps: ReadingDeps,
  pages: number,
): Promise<void> {
  const more = Math.floor(pages) - 1
  if (more < 1) {
    return
  }
  const own = userAllowance(deps.userId)
  await deps.consumeLimit(own.key, own.rule, more)
  await deps.consumeLimit(sharedAllowance.key, sharedAllowance.rule, more)
}

/**
 * The file as it arrived: its size is known before its bytes are read, so a
 * file too large to read is refused without reading it.
 */
export interface ReadingUpload {
  size: number
  bytes(): Promise<Uint8Array>
}

/** An upload of bytes already in memory. */
export const uploadOf = (bytes: Uint8Array): ReadingUpload => ({
  size: bytes.byteLength,
  bytes: () => Promise.resolve(bytes),
})

export async function readReceipt(
  deps: ReadingDeps,
  propertyId: string,
  upload: ReadingUpload,
): Promise<ReadReceiptResult> {
  const refused = await recordingCheck(
    { userId: deps.userId, sharing: deps.sharing, log: deps.log },
    propertyId,
  )
  if (refused) {
    return refused
  }
  if (!(await deps.plans.isCovered(propertyId))) {
    return refuse('reading_not_available')
  }
  if (!(await deps.choice.isOn(deps.userId))) {
    return refuse('reading_not_available')
  }
  if (!deps.ai) {
    return refuse('reading_unavailable')
  }
  if (upload.size > MAX_READING_BYTES) {
    return refuse('reading_file_too_large')
  }
  const bytes = await upload.bytes()
  let file: ReturnType<typeof checkUpload>
  try {
    file = checkUpload(bytes)
  } catch (error) {
    if (!(error instanceof UploadError)) {
      throw error
    }
    deps.log.warn('receipt_reading.refused', {
      propertyId,
      problem: error.problem,
    })
    return refuse('receipt_unsupported_type')
  }

  const counted = await countFirstPage(deps, propertyId)
  if (counted) {
    return 'availableAt' in counted
      ? { ...refuse('reading_limit_reached'), availableAt: counted.availableAt }
      : counted
  }

  let reading: Awaited<ReturnType<Ai['readDocument']>>
  try {
    reading = await deps.ai.readDocument({
      feature: 'receipt',
      file: { bytes, contentType: file.contentType },
      instructions: receiptInstructions(deps.locale),
      schema: receiptSchema(),
    })
  } catch (error) {
    if (error instanceof AiError) {
      // The provider has logged it with its class.
      return refuse('reading_unavailable')
    }
    throw error
  }
  await countOtherPages(deps, reading.pages)

  const answer = receiptAnswer.safeParse(reading.answer)
  if (!answer.success) {
    // The model broke its schema: nothing was found, and nothing is filled in.
    deps.log.warn('receipt_reading.answer_invalid', { propertyId })
    return { ok: true, suggestion: NOTHING_FOUND }
  }
  const { periods } = await deps.ownership.history(propertyId)
  return {
    ok: true,
    suggestion: toSuggestion(answer.data, {
      today: isoDateInFinland(deps.now()),
      ownedFrom: periods.at(-1)?.validFrom ?? NO_OWNERSHIP,
    }),
  }
}
