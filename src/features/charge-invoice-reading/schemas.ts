// Input for the charge invoice reading's server functions, shared with the
// correction page. Errors are reason codes (src/lib/reasons.ts), never text.
import { z } from 'zod'
import { typedAmount } from '#/features/recurring-amounts/schemas'
import { parseFiDate } from '#/lib/dates'
import type { FieldReason } from '#/lib/reasons'
import {
  MAX_DATES,
  MAX_POINT_LENGTH,
  MAX_POINTS,
  MAX_WHAT_LENGTH,
  POINT_STATUSES,
  TIME,
} from './stored-reading'

const id = z.string().min(1).max(64)

export const chargeInvoiceRefInput = z.object({
  propertyId: id,
  documentId: id,
})

/** A start month as chosen: `YYYY-MM`. */
const startMonth = z
  .string({ error: 'charge_invoice_start_required' satisfies FieldReason })
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, {
    error: 'charge_invoice_start_required' satisfies FieldReason,
  })

/**
 * The corrections of a reading, period by period and line by line as the
 * reading has them. A null value keeps what is stored: the start month, the
 * amount, or (a target) the automatic match.
 */
export const saveCorrectionsInput = chargeInvoiceRefInput.extend({
  /** The version of the reading the page was opened with. */
  version: z.string().min(1).max(32),
  periods: z
    .array(
      z.object({
        start: startMonth.nullable(),
        lines: z
          .array(
            z.object({
              amount: typedAmount.nullable(),
              /** `new`, `skip` or a charge's id; null is the automatic match. */
              target: z.string().min(1).max(64).nullable(),
            }),
          )
          .max(50),
      }),
    )
    .max(24),
})
export type SaveCorrectionsInput = z.infer<typeof saveCorrectionsInput>
/** What the page sends: amounts as typed, before the schema makes them cents. */
export type SaveCorrectionsFields = z.input<typeof saveCorrectionsInput>

/** A text the user must give: spaces around it dropped, at most `max` long. */
const requiredText = (
  max: number,
  required: FieldReason,
  tooLong: FieldReason,
) =>
  z
    .string({ error: required })
    .trim()
    .min(1, { error: required })
    .max(max, { error: tooLong })

/** A day as typed (`8.9.2026`, `08/09/2026`), as ISO. */
const typedDay = z
  .string({ error: 'date_invalid' satisfies FieldReason })
  .transform((text, context) => {
    const day = parseFiDate(text)
    if (day === undefined) {
      context.addIssue({
        code: 'custom',
        message: 'date_invalid' satisfies FieldReason,
      })
      return z.NEVER
    }
    return day
  })

/** A time as typed (`17.00`, `9:30`) as `HH:MM`; empty is none. */
const typedTime = z
  .string({ error: 'summary_time_invalid' satisfies FieldReason })
  .transform((text, context) => {
    const typed = text.trim()
    if (typed === '') {
      return null
    }
    const parts = /^(\d{1,2})[.:](\d{2})$/.exec(typed)
    const time = parts ? `${parts[1].padStart(2, '0')}:${parts[2]}` : typed
    if (!TIME.test(time)) {
      context.addIssue({
        code: 'custom',
        message: 'summary_time_invalid' satisfies FieldReason,
      })
      return z.NEVER
    }
    return time
  })

/**
 * The corrected summary as the correction page has it: each point and date by
 * its place in the stored list (`index`), so the server can tell one it
 * doesn't have; the page number is never sent. The limits are the reading's.
 */
export const summaryFields = z.object({
  points: z
    .array(
      z.object({
        index: z.number().int().min(0).max(MAX_POINTS),
        text: requiredText(
          MAX_POINT_LENGTH,
          'summary_text_required',
          'summary_text_too_long',
        ),
        status: z.enum(POINT_STATUSES),
      }),
    )
    .max(MAX_POINTS),
  dates: z
    .array(
      z.object({
        index: z.number().int().min(0).max(MAX_DATES),
        date: typedDay,
        time: typedTime,
        what: requiredText(
          MAX_WHAT_LENGTH,
          'summary_what_required',
          'summary_what_too_long',
        ),
      }),
    )
    .max(MAX_DATES),
})

export const saveSummaryInput = chargeInvoiceRefInput
  .extend({
    /** The version of the reading the page was opened with. */
    version: z.string().min(1).max(32),
  })
  .extend(summaryFields.shape)
export type SaveSummaryInput = z.infer<typeof saveSummaryInput>
/** What the page sends: the day and the time as typed. */
export type SummaryFields = z.input<typeof summaryFields>

export const acceptChargeInvoiceInput = chargeInvoiceRefInput.extend({
  /** The key of the suggestion the user saw. */
  key: z.string().min(1).max(32),
})

/** Reading a paper before it is saved: the text fields next to its file. */
export const readPaperInput = z.object({
  propertyId: id,
  /** The kind the user chose; only a housing company paper is read. */
  kind: z.string().min(1).max(32),
})

/**
 * A reading sent back to be stored with its document. Any text is taken here:
 * the server tells one it didn't make by its seal, and a too long one is
 * refused there, logged, and not an error of the request.
 */
export const attachReadingInput = chargeInvoiceRefInput.extend({
  reading: z.string(),
})
