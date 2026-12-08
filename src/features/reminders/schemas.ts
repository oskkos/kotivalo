import { z } from 'zod'

/** The switch for all of a user's email reminders. */
export const reminderEmailsInput = z.object({ on: z.boolean() })
