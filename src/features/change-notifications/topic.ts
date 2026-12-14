// The push `Topic` of a person's changes on a flat (design.md, decision 5):
// a newer message with the same topic replaces one not yet delivered. A topic
// is at most 32 URL-safe base64 characters, so it is a hash of the group's
// identity, which also keeps the ids out of the push service's view.
import { toBase64Url } from '#/lib/base64url'

export const TOPIC_LENGTH = 32

export async function changeTopic(
  propertyId: string,
  actorId: string,
): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`${propertyId}:${actorId}`),
  )
  return toBase64Url(new Uint8Array(digest)).slice(0, TOPIC_LENGTH)
}
