// Input for rent, charges and the financing charge treatment, shared by the
// forms and the server functions. Errors are reason codes
// (src/lib/reasons.ts), never text.
import { z } from 'zod'
import { typedDate } from '#/features/ownership/schemas'
import { parseDecimal } from '#/lib/decimal'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import {
  FINANCING_TREATMENTS,
  RECURRING_AMOUNT_KINDS,
} from '#/server/db/schema'

const id = z.string().min(1).max(64)

/** The largest monthly amount: 99 999,99 €. */
export const MAX_AMOUNT = 9_999_999

/** A monthly amount as typed in euros: "214", "214,50", in cents. */
export const typedAmount = z
  .string({ error: 'amount_invalid' satisfies FieldReason })
  .transform((text, context) => {
    const cents = parseDecimal(text, 2)
    if (cents === undefined || cents > MAX_AMOUNT) {
      context.addIssue({ code: 'custom', message: 'amount_invalid' })
      return z.NEVER
    }
    return cents
  })

/** A start date as typed; amounts and treatments change on the 1st. */
export const monthStartDate = typedDate.refine((date) => date.endsWith('-01'), {
  error: 'amount_date_not_month_start' satisfies FieldReason,
})

/** The longest note of a one-off month, in characters. */
export const MAX_EXCEPTION_NOTE = 200

/** A month as typed: `YYYY-MM`. */
export const typedMonth = z
  .string({ error: 'month_exception_no_amount' satisfies FieldReason })
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, {
    error: 'month_exception_no_amount' satisfies FieldReason,
  })

/** A one-off month's note: trimmed, at most 200 characters, empty is none. */
export const monthExceptionNote = z
  .string({ error: 'month_exception_note_too_long' satisfies FieldReason })
  .trim()
  .max(MAX_EXCEPTION_NOTE, {
    error: 'month_exception_note_too_long' satisfies FieldReason,
  })
  .transform((text) => (text === '' ? null : text))

/** The sequence a one-off charge is for: the maintenance charge or a financing charge's id. */
export const MAINTENANCE_KEY = 'maintenance'

/** A one-off charge for a month (openspec: recurring-amounts). */
export const setChargeExceptionInput = z.object({
  propertyId: id,
  /** `maintenance` or a financing charge's id. */
  charge: id,
  month: typedMonth,
  amount: typedAmount,
  note: monthExceptionNote,
})

export const removeChargeExceptionInput = z.object({
  propertyId: id,
  exceptionId: id,
})

export const recurringAmountKind = z.enum(RECURRING_AMOUNT_KINDS)

export const propertyRefInput = z.object({ propertyId: id })

/** A financing charge's name as typed: trimmed, 1 to 60 characters. */
export const financingChargeName = z
  .string({ error: 'financing_charge_name_required' satisfies FieldReason })
  .trim()
  .min(1, { error: 'financing_charge_name_required' satisfies FieldReason })
  .max(60, { error: 'financing_charge_name_too_long' satisfies FieldReason })

/** A charge id names one financing charge, and a financing charge needs one. */
const chargeMatchesKind = (input: { kind: string; chargeId?: string }) =>
  (input.kind === 'financing_charge') === (input.chargeId !== undefined)

export const setAmountInput = z
  .object({
    propertyId: id,
    kind: recurringAmountKind,
    chargeId: id.optional(),
    amount: typedAmount,
    from: monthStartDate,
  })
  .refine(chargeMatchesKind, {
    error: 'financing_charge_not_found' satisfies AlertReason,
    path: ['chargeId'],
  })

export const undoAmountInput = z
  .object({
    propertyId: id,
    kind: recurringAmountKind,
    chargeId: id.optional(),
  })
  .refine(chargeMatchesKind, {
    error: 'financing_charge_not_found' satisfies AlertReason,
    path: ['chargeId'],
  })

export const addFinancingChargeInput = z.object({
  propertyId: id,
  name: financingChargeName,
  amount: typedAmount,
  from: monthStartDate,
})

export const renameFinancingChargeInput = z.object({
  propertyId: id,
  chargeId: id,
  name: financingChargeName,
})

/**
 * What the treatment form is opened with (openspec: charge-invoice-reading,
 * "Setting the treatment a document suggests"): the treatment, the first of a
 * month and the document it comes from. A value the form wouldn't accept is
 * dropped, and the rest is kept.
 */
export const treatmentSearch = z.object({
  treatment: z.enum(FINANCING_TREATMENTS).optional().catch(undefined),
  from: z.iso
    .date()
    .refine((date) => date.endsWith('-01'))
    .optional()
    .catch(undefined),
  document: id.optional().catch(undefined),
})

export const setTreatmentInput = z.object({
  propertyId: id,
  treatment: z.enum(FINANCING_TREATMENTS),
  from: monthStartDate,
})
