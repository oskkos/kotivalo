// What is stored of a charge invoice's reading (openspec: charge-invoice-reading,
// design decision 4): the checked values, never the provider's raw answer.
// The JSON is parsed and written only here, so the database needs no JSON
// functions. `version` lets a later change widen the shape. Pure.
import { z } from 'zod'
import type { ChargeInvoiceAnswer } from './instructions'

/** What a housing company document is, as the model sorts it. */
export const READING_KINDS = [
  'charge_invoice',
  'charge_notice',
  'charge_proposal',
  'other',
] as const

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

/** What a line's unit price is for, as the model gives it. */
export const PRICE_BASES = [
  'area',
  'shares',
  'person',
  'flat',
  'piece',
  'cubic_metre',
] as const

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
   * What the unit price is for; null when unknown, as in a reading stored
   * before the basis was. Used only for a new water charge.
   */
  basis: z.enum(PRICE_BASES).nullable().default(null),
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

/** The largest amount kept, in cents (99 999,99 €). */
const MAX_CENTS = 9_999_999

/** Euros as whole cents, or null for a value that isn't a sum of whole cents in range. */
function toCents(euros: number | null): number | null {
  if (euros === null || !Number.isFinite(euros)) {
    return null
  }
  const cents = Math.round(euros * 100)
  if (Math.abs(euros * 100 - cents) > 1e-6 || cents < 0 || cents > MAX_CENTS) {
    return null
  }
  return cents
}

/** A name trimmed; null when empty or over the length kept (unknown, not cut). */
function toName(text: string | null): string | null {
  const name = text?.trim()
  return name && name.length <= MAX_NAME_LENGTH ? name : null
}

function toDate(text: string | null): string | null {
  const parsed = isoDate.safeParse(text?.trim())
  return parsed.success ? parsed.data : null
}

/**
 * Checks every value of the provider's answer and keeps what is sound: sums
 * as whole cents, dates as real dates, names trimmed. A value out of
 * range becomes null rather than failing the reading, and a line of 0 € is
 * dropped (the invitation's misread).
 */
export function toStoredReading(answer: ChargeInvoiceAnswer): StoredReading {
  return {
    version: 1,
    kind: answer.kind,
    company: toName(answer.company),
    unit: toName(answer.unit),
    periods: answer.periods.map((period) => ({
      start: toDate(period.start),
      end: toDate(period.end),
      total: toCents(period.monthly_total),
      lines: period.lines
        .map((line): StoredLine => ({
          type: line.type,
          // A line's unknown name is empty: the card names the line by its type.
          name: toName(line.name) ?? '',
          amount: toCents(line.monthly_amount),
          unitPrice: toCents(line.unit_price),
          quantity:
            line.quantity !== null &&
            Number.isFinite(line.quantity) &&
            line.quantity > 0
              ? line.quantity
              : null,
          basis: line.basis,
        }))
        .filter(
          (line) =>
            line.amount !== 0 &&
            !(line.amount === null && line.unitPrice === 0),
        ),
    })),
  }
}
