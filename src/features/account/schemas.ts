import { z } from 'zod'
import { COLOR_SCHEMES } from '#/lib/color-scheme'

/** One of the three appearances; anything else is refused. */
export const colorSchemeSchema = z.enum(COLOR_SCHEMES)

export const colorSchemeInput = z.object({ colorScheme: colorSchemeSchema })
