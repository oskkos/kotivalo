// A paper's reading made before there is a document to store it with, handed
// to the browser sealed by the server and sent back when the document is saved
// (openspec: read-paper-on-file-choice, design decision 1). The seal says that
// this server made the reading, from exactly this file, for this user and
// flat, at most 24 hours ago; what the card tells co-owners was read by AI
// can't be put in by a request.
import { z } from 'zod'
import type { Seal } from '#/server/seal/seal'
import { storedReadingSchema } from './stored-reading'

/** The seal's purpose: a text sealed for another purpose doesn't open. */
export const SEAL_PURPOSE = 'charge-invoice-reading'

/** How long a sealed reading may be used. */
export const SEALED_READING_LIFETIME_MS = 24 * 60 * 60 * 1000

/** The longest sealed text taken; a longer one is refused as one that doesn't open. */
export const MAX_SEALED_READING_LENGTH = 100_000

const sealedReadingSchema = z.object({
  version: z.literal(1),
  userId: z.string(),
  propertyId: z.string(),
  /** The SHA-256 of the file's bytes the server received, in hex. */
  file: z.string(),
  reading: storedReadingSchema,
  pages: z.number().int().nonnegative(),
  pagesAsked: z.number().int().nonnegative(),
  model: z.string(),
  /** The last moment it may be used, in epoch milliseconds. */
  expires: z.number().int(),
})
export type SealedReading = z.infer<typeof sealedReadingSchema>

/** What a reading is made for; its seal must match all three. */
export interface SealedFor {
  userId: string
  propertyId: string
  file: string
}

/** Why a sealed reading was not taken. */
export type SealedProblem =
  | 'too_long'
  | 'not_sealed'
  | 'invalid'
  | 'expired'
  | 'other_user'
  | 'other_flat'
  | 'other_file'

export type OpenedReading =
  { ok: true; reading: SealedReading } | { ok: false; problem: SealedProblem }

/** The SHA-256 of `bytes` in hex. */
export async function hashFile(
  bytes: Uint8Array<ArrayBuffer>,
): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
}

/** The reading sealed for the browser to hold, valid 24 hours from `now`. */
export function sealReading(
  seal: Seal,
  reading: Omit<SealedReading, 'version' | 'expires'>,
  now: Date,
): Promise<string> {
  const value: SealedReading = {
    version: 1,
    ...reading,
    expires: now.getTime() + SEALED_READING_LIFETIME_MS,
  }
  return seal.seal(SEAL_PURPOSE, JSON.stringify(value))
}

/** The reading inside `text`, if it is the server's own and fits `expected` and `now`. */
export async function openSealedReading(
  seal: Seal,
  text: string,
  expected: SealedFor,
  now: Date,
): Promise<OpenedReading> {
  if (text.length > MAX_SEALED_READING_LENGTH) {
    return { ok: false, problem: 'too_long' }
  }
  const opened = await seal.open(SEAL_PURPOSE, text)
  if (opened === undefined) {
    return { ok: false, problem: 'not_sealed' }
  }
  let parsed: z.ZodSafeParseResult<SealedReading>
  try {
    parsed = sealedReadingSchema.safeParse(JSON.parse(opened))
  } catch {
    return { ok: false, problem: 'invalid' }
  }
  if (!parsed.success) {
    return { ok: false, problem: 'invalid' }
  }
  const reading = parsed.data
  if (now.getTime() > reading.expires) {
    return { ok: false, problem: 'expired' }
  }
  if (reading.userId !== expected.userId) {
    return { ok: false, problem: 'other_user' }
  }
  if (reading.propertyId !== expected.propertyId) {
    return { ok: false, problem: 'other_flat' }
  }
  if (reading.file !== expected.file) {
    return { ok: false, problem: 'other_file' }
  }
  return { ok: true, reading }
}
