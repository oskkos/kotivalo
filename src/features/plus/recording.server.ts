// Whether the signed-in user may record on a flat, with the reason when not
// (openspec: plus, "What a read-only flat allows"). Each recording feature
// runs it before writing, so a refusal has the right reason; the write checks
// the same rule again in SQL (`mayRecord` in `server/db/plan.ts`).
import type { SharingRepository } from '#/features/sharing/sharing.repository.server'
import type { Logger } from '#/server/log/log'

export const notFound = { ok: false, reason: 'property_not_found' } as const
export const ownerOnly = { ok: false, reason: 'sharing_owner_only' } as const
export const readOnly = { ok: false, reason: 'flat_read_only' } as const

export type RecordingRefusal =
  typeof notFound | typeof ownerOnly | typeof readOnly

/**
 * `property_not_found` without access, `sharing_owner_only` for a member
 * without recording rights, `flat_read_only` for anyone else whose plan (a
 * member's: the owners') doesn't let them record on the flat, or nothing when
 * they may.
 */
export async function recordingCheck(
  deps: {
    userId: string
    sharing: Pick<SharingRepository, 'recordingAccess'>
    log: Logger
  },
  propertyId: string,
): Promise<RecordingRefusal | undefined> {
  const access = await deps.sharing.recordingAccess(deps.userId, propertyId)
  if (!access) {
    return notFound
  }
  if (access.role !== 'owner' && !access.recording) {
    return ownerOnly
  }
  if (!access.canRecord) {
    deps.log.warn('plus.read_only_refused', { propertyId })
    return readOnly
  }
  return undefined
}
