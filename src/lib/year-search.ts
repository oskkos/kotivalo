// The year shown on a page, in its address: `?year=2025`. Anything else is
// ignored, and the page shows its own default.
import { z } from 'zod'

export const yearParam = z
  .number()
  .int()
  .min(2000)
  .max(2100)
  .optional()
  .catch(undefined)

export const yearSearch = z.object({ year: yearParam })
