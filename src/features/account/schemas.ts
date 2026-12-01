import { z } from 'zod'
import { codeSchema } from '#/features/authentication/schemas'
import { COLOR_SCHEMES } from '#/lib/color-scheme'

/** One of the three appearances; anything else is refused. */
export const colorSchemeSchema = z.enum(COLOR_SCHEMES)

export const colorSchemeInput = z.object({ colorScheme: colorSchemeSchema })

/** The 6-digit code that confirms deleting the account. */
export const deleteAccountInput = z.object({ code: codeSchema })
