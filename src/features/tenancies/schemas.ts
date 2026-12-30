// Input for tenancies, shared by the forms and the server functions. Date
// rules that need the flat's other tenancies or today are in rules.ts and
// notice.ts. Errors are reason codes (src/lib/reasons.ts), never text.
import { z } from 'zod'
import { typedDate } from '#/features/ownership/schemas'
import {
  monthExceptionNote,
  typedAmount,
  typedMonth,
} from '#/features/recurring-amounts/schemas'
import { chargeFields } from '#/lib/charge-fields'
import { parseDecimal } from '#/lib/decimal'
import type { FieldReason } from '#/lib/reasons'
import { fullName, MAX_TENANTS } from '#/lib/tenant-names'
import { CONTRACT_TYPES, NOTICE_GIVERS } from '#/server/db/schema'

/** Whether a tenancy's contract is made (openspec: "Marking a tenancy's contract made"). */
export const CONTRACT_STATES = ['made', 'not_made'] as const
export type ContractState = (typeof CONTRACT_STATES)[number]

const id = z.string().min(1).max(64)
const reason = (code: FieldReason) => ({ error: code })

/** The longest full name and phone number of a tenant, in characters. */
export const MAX_TENANT_NAME = 100
export const MAX_TENANT_PHONE = 30

/** Trimmed text; empty becomes null. */
const optional = (max: number, code: FieldReason) =>
  z
    .string(reason(code))
    .trim()
    .max(max, reason(code))
    .transform((text) => (text === '' ? null : text))

export const typedFirstName = z
  .string(reason('tenant_name_required'))
  .trim()
  .min(1, reason('tenant_name_required'))
  .max(MAX_TENANT_NAME, reason('tenant_name_too_long'))

export const typedLastName = optional(MAX_TENANT_NAME, 'tenant_name_too_long')

export const typedTenantPhone = optional(
  MAX_TENANT_PHONE,
  'tenant_phone_too_long',
)

/** An optional email address: trimmed, empty becomes null. */
export const typedTenantEmail = z
  .string(reason('email_invalid'))
  .trim()
  .max(254, reason('email_invalid'))
  .transform((text, context) => {
    if (text === '') {
      return null
    }
    if (!z.email().safeParse(text).success) {
      context.addIssue({ code: 'custom', message: 'email_invalid' })
      return z.NEVER
    }
    return text
  })

/**
 * Whether a last name makes the full name too long; the first name alone is
 * checked by its own schema.
 */
export function tenantNameTooLong(firstName: string, lastName: string) {
  return (
    lastName.trim() !== '' &&
    fullName({ firstName: firstName.trim(), lastName: lastName.trim() })
      .length > MAX_TENANT_NAME
  )
}

/** A tenant as typed; a too long full name is told on the last name. */
const typedTenantFields = z
  .object({
    firstName: typedFirstName,
    lastName: typedLastName,
    phone: typedTenantPhone,
    email: typedTenantEmail,
  })
  .superRefine((tenant, context) => {
    if (tenantNameTooLong(tenant.firstName, tenant.lastName ?? '')) {
      context.addIssue({
        code: 'custom',
        path: ['lastName'],
        message: 'tenant_name_too_long' satisfies FieldReason,
      })
    }
  })

/** A tenancy's tenants in order (openspec: "The tenants of a tenancy"). */
const typedTenants = z
  .array(typedTenantFields, reason('tenant_name_required'))
  .min(1, reason('tenant_name_required'))
  .max(MAX_TENANTS, reason('tenants_too_many'))

/** A due day as typed: a whole number from 1 to 31. */
export const typedDueDay = z
  .string(reason('tenancy_due_day_invalid'))
  .trim()
  .transform((text, context) => {
    const day = /^\d{1,2}$/.test(text) ? Number(text) : Number.NaN
    if (!Number.isInteger(day) || day < 1 || day > 31) {
      context.addIssue({ code: 'custom', message: 'tenancy_due_day_invalid' })
      return z.NEVER
    }
    return day
  })

/** The largest deposit, in cents. */
export const MAX_DEPOSIT = 10_000_000

/** An optional deposit as typed in euros; empty means none. */
export const typedDeposit = z
  .string(reason('deposit_amount_invalid'))
  .trim()
  .transform((text, context) => {
    if (text === '') {
      return null
    }
    const cents = parseDecimal(text, 2)
    if (cents === undefined || cents <= 0 || cents > MAX_DEPOSIT) {
      context.addIssue({ code: 'custom', message: 'deposit_amount_invalid' })
      return z.NEVER
    }
    return cents
  })

/** A tenancy's details as typed; the term's end only for a fixed term. */
export const tenancyFields = z
  .object({
    tenants: typedTenants,
    contractType: z.enum(CONTRACT_TYPES),
    /** Whether the contract is made; `contractMade` is then its date. */
    contractState: z.enum(CONTRACT_STATES),
    contractMade: z.string().trim(),
    validFrom: typedDate,
    termEnd: z.string().trim(),
    dueDay: typedDueDay,
    deposit: typedDeposit.prefault(''),
  })
  .transform((input, context) => {
    // A contract not made has no date: any date sent with it is ignored.
    const { contractState, ...fields } = input
    let contractMade: string | null = null
    if (contractState === 'made') {
      const made = typedDate.safeParse(fields.contractMade)
      if (!made.success) {
        context.addIssue({
          code: 'custom',
          path: ['contractMade'],
          message: 'date_invalid' satisfies FieldReason,
        })
        return z.NEVER
      }
      contractMade = made.data
    }
    if (fields.contractType === 'open_ended') {
      return { ...fields, contractMade, termEnd: null }
    }
    const termEnd = typedDate.safeParse(fields.termEnd)
    if (!termEnd.success) {
      context.addIssue({
        code: 'custom',
        path: ['termEnd'],
        message: 'tenancy_end_before_start' satisfies FieldReason,
      })
      return z.NEVER
    }
    return { ...fields, contractMade, termEnd: termEnd.data }
  })

/** How a tenancy ended, or how notice was given: the end form's fields. */
const endingFields = z.object({
  noticeGivenBy: z.enum(NOTICE_GIVERS),
  noticeDate: typedDate,
  lastDay: typedDate,
})

/** The number of persons living in the flat: a whole number from 1 to 20. */
export const MAX_OCCUPANTS = 20
export const typedOccupants = z
  .string(reason('occupants_invalid'))
  .trim()
  .transform((text, context) => {
    const persons = /^\d{1,3}$/.test(text) ? Number(text) : Number.NaN
    if (!Number.isInteger(persons) || persons < 1 || persons > MAX_OCCUPANTS) {
      context.addIssue({ code: 'custom', message: 'occupants_invalid' })
      return z.NEVER
    }
    return persons
  })

export const createTenancyInput = tenancyFields.and(
  z.object({
    propertyId: id,
    /** The tenancy's first rent, from its start. */
    rent: typedAmount,
    /** The persons living in the flat from the start. */
    occupants: typedOccupants,
    /** An earlier tenancy's ending, recorded with it. */
    ending: endingFields.optional(),
    /** Fees of the previous tenancy to continue, by id. */
    copyFeeIds: z.array(id).max(20).optional(),
  }),
)

export const updateTenancyInput = tenancyFields.and(
  z.object({
    propertyId: id,
    tenancyId: id,
    /** The tenancy's version when the form was opened. */
    version: z.number().int(),
  }),
)

export const endTenancyInput = endingFields.extend({
  propertyId: id,
  tenancyId: id,
})

export const tenancyRefInput = z.object({ propertyId: id, tenancyId: id })

/** The day a tenancy's contract was made (openspec: "Marking a tenancy's contract made"). */
export const markContractMadeInput = tenancyRefInput.extend({
  contractMade: typedDate,
})

/** A tenancy's new rent from a date (openspec: "Changing a tenancy's rent"). */
export const setTenancyRentInput = tenancyRefInput.extend({
  amount: typedAmount,
  from: typedDate,
  /**
   * The latest index month (`YYYY-MM`) the form's suggestion used, when it
   * showed one (openspec: rent-increases, "The index figure an increase
   * used"). The server looks the figure up; the browser never sends it.
   */
  indexMonth: typedMonth.optional(),
})

/** A tenancy's one-off rent for a month (openspec: "A one-off rent for a month"). */
export const setRentExceptionInput = tenancyRefInput.extend({
  month: typedMonth,
  amount: typedAmount,
  note: monthExceptionNote,
})

export const removeRentExceptionInput = tenancyRefInput.extend({
  exceptionId: id,
})

/** A tenancy's new occupants from a date (openspec: "Changing the occupants"). */
export const setTenancyOccupantsInput = tenancyRefInput.extend({
  persons: typedOccupants,
  from: typedDate,
})

/** A new tenant fee with its first amount (openspec: "Adding a tenant fee"). */
export const addTenantFeeInput = tenancyRefInput
  .and(chargeFields)
  .and(z.object({ amount: typedAmount, from: typedDate }))

/** A tenant fee's new amount from a date ("Changing a tenant fee"). */
export const setTenantFeeInput = tenancyRefInput.extend({
  feeId: id,
  amount: typedAmount,
  from: typedDate,
})

export const tenantFeeRefInput = tenancyRefInput.extend({ feeId: id })

export const propertyRefInput = z.object({ propertyId: id })
