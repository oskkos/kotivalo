// What is stored of a charge invoice's reading (openspec: charge-invoice-reading,
// design decision 4): the checked values, never the provider's raw answer.
// The JSON is parsed and written only here, so the database needs no JSON
// functions. `version` lets a later change widen the shape. Pure.
import { z } from 'zod'
import { DOCUMENT_CATEGORIES } from '#/server/db/schema'
import type { ChargeInvoiceAnswer } from './instructions'

/** What a housing company document is, as the model sorts it. */
export const READING_KINDS = [
  'charge_invoice',
  'charge_notice',
  'charge_proposal',
  'other',
] as const

/** What a summary point says of its matter. */
export const POINT_STATUSES = ['decided', 'proposed', 'info'] as const
export type PointStatus = (typeof POINT_STATUSES)[number]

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

/** A time of day as `HH:MM`. */
export const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

/** The longest summary point and date description kept. */
export const MAX_POINT_LENGTH = 300
export const MAX_WHAT_LENGTH = 200
/** The most points and dates kept. */
export const MAX_POINTS = 8
export const MAX_DATES = 10

const storedPoint = z.object({
  text: z.string().min(1).max(MAX_POINT_LENGTH),
  status: z.enum(POINT_STATUSES),
  /** The page it is on, from 1; null when the answer's page isn't one of those read. */
  page: z.number().int().positive().nullable(),
})
export type StoredPoint = z.infer<typeof storedPoint>

const storedDate = z.object({
  date: isoDate,
  /** `HH:MM`; null when the paper gives none. */
  time: z.string().regex(TIME).nullable(),
  what: z.string().min(1).max(MAX_WHAT_LENGTH),
  page: z.number().int().positive().nullable(),
})
export type StoredDate = z.infer<typeof storedDate>

/** The longest sentence of the treatment kept. */
export const MAX_SENTENCE_LENGTH = 500

/** The treatment a housing company's document states for the financing charges. */
const storedTreatment = z.object({
  /** The code names of `financing_treatments`. */
  value: z.enum(['income_recognised', 'capitalised']),
  /** Whether the general meeting decided it, or the document says it only as a proposal. */
  decided: z.enum(['decided', 'proposed', 'unknown']),
  /** The first day of the financial year it is for, when the document prints it. */
  from: isoDate.nullable(),
  /** The sentence it was read from, word for word. */
  sentence: z.string().min(1).max(MAX_SENTENCE_LENGTH),
})
export type StoredTreatment = z.infer<typeof storedTreatment>

export const storedReadingSchema = z.object({
  version: z.literal(1),
  kind: z.enum(READING_KINDS),
  /**
   * What the paper is as a whole; null when none fits, and in a reading
   * stored before the category was read (`version` stays 1).
   */
  category: z.enum(DOCUMENT_CATEGORIES).nullable().default(null),
  company: z.string().max(MAX_NAME_LENGTH).nullable(),
  unit: z.string().max(MAX_NAME_LENGTH).nullable(),
  periods: z.array(storedPeriod),
  /**
   * Null when the document states none, and in a reading stored before the
   * treatment was read (`version` stays 1: change 1's code ignores the key).
   */
  treatment: storedTreatment.nullable().default(null),
  /**
   * What the paper says to a landlord, and the days it names (openspec:
   * add-paper-summary). Null in a reading stored before they were read; an
   * empty list when the paper had nothing to say.
   */
  summary: z.array(storedPoint).nullable().default(null),
  dates: z.array(storedDate).nullable().default(null),
  /**
   * The user corrected the summary or the dates: reading again would undo it
   * (`isAsRead`). Absent until then, so older readings need no change.
   */
  summaryCorrected: z.boolean().optional(),
})
export type StoredReading = z.infer<typeof storedReadingSchema>

/** A reading that found nothing: what an answer that doesn't parse is stored as. */
export const NOTHING_FOUND: StoredReading = {
  version: 1,
  kind: 'other',
  category: null,
  company: null,
  unit: null,
  periods: [],
  treatment: null,
  summary: [],
  dates: [],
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
 * A sentence that names the financing charge: a sentence only about the loan
 * share payments (lainaosuudet) or the maintenance charge gives no treatment.
 * The stems cover every inflection and the Swedish definite forms.
 */
const NAMES_FINANCING_CHARGE =
  /rahoitusvastik|pääomavastik|finansieringsvederlag|kapitalvederlag/iu

/**
 * The treatment of the answer; null when it states none or has no sentence to
 * show, because a treatment is never suggested without the sentence it was
 * read from, and that sentence must name the financing charge.
 */
function toTreatment(
  answer: ChargeInvoiceAnswer['financing_treatment'],
): StoredTreatment | null {
  if (answer.treatment === 'not_stated') {
    return null
  }
  const sentence = answer.quote?.trim()
  if (
    !sentence ||
    sentence.length > MAX_SENTENCE_LENGTH ||
    !NAMES_FINANCING_CHARGE.test(sentence)
  ) {
    return null
  }
  let decided: StoredTreatment['decided'] = 'unknown'
  if (answer.decided !== null) {
    decided = answer.decided ? 'decided' : 'proposed'
  }
  return {
    value: answer.treatment === 'income' ? 'income_recognised' : 'capitalised',
    decided,
    from: toDate(answer.from),
    sentence,
  }
}

/** A page of the answer when it is one of the pages the provider counted. */
function toPage(page: number, pages: number): number | null {
  return Number.isInteger(page) && page >= 1 && page <= pages ? page : null
}

/**
 * The summary and the dates of the answer: each point and date is checked on
 * its own and one that fails is left out; the first `MAX_POINTS` and
 * `MAX_DATES` that pass are kept, in the answer's order.
 */
function toSummary(
  answer: Pick<ChargeInvoiceAnswer, 'summary' | 'dates'>,
  pages: number,
): { summary: StoredPoint[]; dates: StoredDate[] } {
  const summary: StoredPoint[] = []
  for (const point of answer.summary ?? []) {
    const text = point.text.trim()
    const status = POINT_STATUSES.find((word) => word === point.status)
    if (text && text.length <= MAX_POINT_LENGTH && status) {
      summary.push({ text, status, page: toPage(point.page, pages) })
    }
  }
  const dates: StoredDate[] = []
  for (const item of answer.dates ?? []) {
    const date = toDate(item.date)
    const what = item.what.trim()
    if (date && what && what.length <= MAX_WHAT_LENGTH) {
      const time = item.time?.trim() ?? null
      dates.push({
        date,
        time: time !== null && TIME.test(time) ? time : null,
        what,
        page: toPage(item.page, pages),
      })
    }
  }
  return {
    summary: summary.slice(0, MAX_POINTS),
    dates: dates.slice(0, MAX_DATES),
  }
}

/**
 * Checks every value of the provider's answer and keeps what is sound: sums
 * as whole cents, dates as real dates, names trimmed. A value out of
 * range becomes null rather than failing the reading, and a line of 0 € is
 * dropped (the invitation's misread). `pages` is what the provider counted:
 * a point on a page beyond them has no page.
 */
export function toStoredReading(
  answer: ChargeInvoiceAnswer,
  pages: number,
): StoredReading {
  return {
    version: 1,
    kind: answer.kind,
    category: answer.category,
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
    treatment: toTreatment(answer.financing_treatment),
    ...toSummary(answer, pages),
  }
}
