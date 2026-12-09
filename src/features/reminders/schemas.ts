import { z } from 'zod'

/** The switch for all of a user's email reminders. */
export const reminderEmailsInput = z.object({ on: z.boolean() })

const base64url = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/^[A-Za-z0-9_-]+$/)

/** A browser's endpoint; whether it is a known push service is checked on the server. */
const endpoint = z.string().min(1).max(2048)

/** A browser's push subscription, as `PushSubscription.toJSON()` gives it. */
export const pushSubscriptionInput = z.object({
  endpoint,
  keys: z.object({ p256dh: base64url(128), auth: base64url(64) }),
})
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionInput>

/** This browser's endpoint, to ask about or remove its subscription. */
export const pushEndpointInput = z.object({ endpoint })
