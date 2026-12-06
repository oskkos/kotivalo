// Input of the Plus server functions (openspec: plus).
import { z } from 'zod'

export const chooseActiveFlatInput = z.object({
  propertyId: z.string().min(1).max(64),
})
