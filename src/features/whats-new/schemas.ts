import { z } from 'zod'

export const markSeenInput = z.object({ id: z.string().min(1).max(64) })
