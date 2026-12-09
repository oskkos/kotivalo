import { z } from 'zod'

/**
 * Where a page of the change history starts: the last change of the page
 * before, by its time (epoch milliseconds) and id.
 */
export const changeCursorInput = z.object({
  createdAt: z.number().int().nonnegative(),
  id: z.string().min(1).max(64),
})

export const changeHistoryInput = z.object({
  propertyId: z.string().min(1).max(64),
  before: changeCursorInput.optional(),
})
