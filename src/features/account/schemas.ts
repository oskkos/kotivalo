import { z } from 'zod'
import {
  codeSchema,
  emailSchema,
  pushEndpointSchema,
} from '#/features/authentication/schemas'
import { COLOR_SCHEMES } from '#/lib/color-scheme'

/** One of the three appearances; anything else is refused. */
export const colorSchemeSchema = z.enum(COLOR_SCHEMES)

export const colorSchemeInput = z.object({ colorScheme: colorSchemeSchema })

/** The 6-digit code that confirms deleting the account. */
export const deleteAccountInput = z.object({ code: codeSchema })

/** The current address's code, which each later step sends again. */
export const currentCodeInput = z.object({ currentCode: codeSchema })

export const newEmailCodeInput = z.object({
  currentCode: codeSchema,
  newEmail: emailSchema,
})

export const changeEmailInput = z.object({
  currentCode: codeSchema,
  newEmail: emailSchema,
  newCode: codeSchema,
  /** This browser's push subscription, which stays. */
  pushEndpoint: pushEndpointSchema.optional(),
})
