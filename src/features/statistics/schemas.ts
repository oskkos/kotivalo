// Input for the statistics server function and route (openspec: statistics).
// Every search parameter is optional, and one that is invalid is left out
// rather than refused: the page opens on its defaults.
import { z } from 'zod'
import { personChoice, urlPerson } from '#/features/year-summary/schemas'

export const statisticsInput = z.object({
  person: personChoice.optional(),
})

/** The flat selector's choice: a flat id; one that isn't a choice is ignored later. */
export const urlFlat = z.string().min(1).max(64).optional().catch(undefined)

/** `year` for *Vuosittain*; the monthly view is the default and has no parameter. */
export const urlView = z.literal('year').optional().catch(undefined)

/** The search parameters of `/statistics`. */
export const statisticsSearch = z.object({
  person: urlPerson,
  flat: urlFlat,
  view: urlView,
})
