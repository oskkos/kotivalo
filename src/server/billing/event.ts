// Reading a payment provider's webhook event: check the signature, then say
// which refund or whose customer it is about and nothing else. The state is never taken from
// the event: it is read from the provider (openspec: plus-subscription,
// design decision 5).
import { z } from 'zod'
import type { EventResult } from './billing'
import { verifyEventSignature } from './signature'

const eventSchema = z.object({
  data: z.object({
    object: z.object({
      object: z.string().optional(),
      id: z.string().optional(),
      customer: z.union([z.string(), z.object({ id: z.string() })]).nullish(),
    }),
  }),
})

export async function subjectOfSignedEvent(options: {
  rawBody: string
  signature: string | null
  /** Without a secret every event is refused. */
  secret: string | undefined
  now: Date
}): Promise<EventResult> {
  const valid = await verifyEventSignature({
    rawBody: options.rawBody,
    header: options.signature,
    secret: options.secret ?? '',
    now: options.now,
  })
  if (!valid) {
    return { ok: false, reason: 'invalid_signature' }
  }
  let json: unknown
  try {
    json = JSON.parse(options.rawBody)
  } catch {
    return { ok: false, reason: 'malformed' }
  }
  const event = eventSchema.safeParse(json)
  if (!event.success) {
    return { ok: false, reason: 'malformed' }
  }
  const object = event.data.data.object
  if (object.object === 'refund' && object.id) {
    return { ok: true, subject: { kind: 'refund', refundId: object.id } }
  }
  let customer: string | undefined
  if (object.object === 'customer') {
    customer = object.id
  } else if (typeof object.customer === 'string') {
    customer = object.customer
  } else {
    customer = object.customer?.id
  }
  return customer
    ? { ok: true, subject: { kind: 'customer', customerId: customer } }
    : { ok: false, reason: 'no_subject' }
}
