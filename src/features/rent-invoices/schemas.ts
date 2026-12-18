// Input for the rent account, shared by its form and the server function.
// Errors are reason codes (src/lib/reasons.ts), never text.
import { z } from 'zod'
import { parseIban } from '#/features/rent-invoices/iban'
import { tenancyRefInput } from '#/features/tenancies/schemas'
import type { FieldReason } from '#/lib/reasons'

const reason = (code: FieldReason) => ({ error: code })

/** The longest account holder's name, in characters. */
export const MAX_ACCOUNT_HOLDER = 70

/** A Finnish IBAN as typed (spaces and case don't matter), as `FI` and 16 digits. */
export const typedIban = z
  .string(reason('iban_invalid'))
  .transform((text, context) => {
    const parsed = parseIban(text)
    if (!parsed.ok) {
      context.addIssue({ code: 'custom', message: parsed.reason })
      return z.NEVER
    }
    return parsed.iban
  })

export const typedAccountHolder = z
  .string(reason('account_holder_required'))
  .trim()
  .min(1, reason('account_holder_required'))
  .max(MAX_ACCOUNT_HOLDER, reason('text_too_long'))

/** A tenancy's rent account ("Setting a tenancy's rent account"). */
export const setRentAccountInput = tenancyRefInput.extend({
  iban: typedIban,
  holder: typedAccountHolder,
})
