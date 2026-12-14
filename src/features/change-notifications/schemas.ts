import { z } from 'zod'

/** The switch for all of a user's change notifications. */
export const changeNotificationsInput = z.object({ on: z.boolean() })
