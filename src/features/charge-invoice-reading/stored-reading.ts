// What is stored of a charge invoice's reading (openspec: charge-invoice-reading,
// design decision 4): the checked values, never the provider's raw answer.
// The JSON is parsed and written only here, so the database needs no JSON
// functions. `version` lets a later change widen the shape. Pure.
import { z } from 'zod'

/** What a housing company document is, as the model sorts it. */
export const READING_KINDS = [
  'charge_invoice',
  'charge_notice',
  'charge_proposal',
  'other',
] as const
export type ReadingKind = (typeof READING_KINDS)[number]

/** What a line of an invoice is a charge for. */
export const LINE_TYPES = [
  'maintenance',
  'extra_maintenance',
  'financing',
  'water',
  'telecom',
  'sauna',
  'parking',
  'project',
  'other',
] as const
export type LineType = (typeof LINE_TYPES)[number]

/** The longest name, company or unit kept. */
export const MAX_NAME_LENGTH = 100

const isoDate = z.iso.date()

const storedLine = z.object({
  type: z.enum(LINE_TYPES),
  name: z.string().max(MAX_NAME_LENGTH),
  /** The monthly amount in cents. */
  amount: z.number().int().nonnegative().nullable(),
  /** The unit price in cents (per person, piece, …). */
  unitPrice: z.number().int().nonnegative().nullable(),
  quantity: z.number().positive().nullable(),
  /**
   * The user's choice on the correction page: `maintenance`, a financing
   * charge's or a usage charge's id, `new` or `skip`.
   */
  target: z.string().max(64).optional(),
})
export type StoredLine = z.infer<typeof storedLine>

const storedPeriod = z.object({
  start: isoDate.nullable(),
  end: isoDate.nullable(),
  /** The period's monthly total in cents. */
  total: z.number().int().nonnegative().nullable(),
  lines: z.array(storedLine),
})
export type StoredPeriod = z.infer<typeof storedPeriod>

export const storedReadingSchema = z.object({
  version: z.literal(1),
  kind: z.enum(READING_KINDS),
  company: z.string().max(MAX_NAME_LENGTH).nullable(),
  unit: z.string().max(MAX_NAME_LENGTH).nullable(),
  periods: z.array(storedPeriod),
})
export type StoredReading = z.infer<typeof storedReadingSchema>

/** A reading that found nothing: what an answer that doesn't parse is stored as. */
export const NOTHING_FOUND: StoredReading = {
  version: 1,
  kind: 'other',
  company: null,
  unit: null,
  periods: [],
}

/** The stored JSON as a reading; undefined when it doesn't match the shape. */
export function parseStoredReading(json: string): StoredReading | undefined {
  try {
    const parsed = storedReadingSchema.safeParse(JSON.parse(json))
    return parsed.success ? parsed.data : undefined
  } catch {
    return undefined
  }
}

export function stringifyStoredReading(reading: StoredReading): string {
  return JSON.stringify(reading)
}
