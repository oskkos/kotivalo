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

/**
 * Why a guarded write applied nothing, as the feature would say it: a reason,
 * or a function that reads what changed meanwhile and returns the reason.
 */
export class Missed<F> {
  constructor(readonly why: F | (() => F | Promise<F>)) {}
}

/** The write's statement applied nothing: explain it with `why`. */
export const missed = <F>(why: F | (() => F | Promise<F>)): Missed<F> =>
  new Missed(why)

/**
 * The one path for a write that records on a flat (openspec: plus, "What a
 * read-only flat allows"). It refuses with `recordingCheck`'s reason before
 * `write` runs. `write` checks the feature's own rules, runs its guarded
 * statement and records the change with `recordChange` once it applied, or
 * returns `missed(why)` when the statement applied nothing. A miss is then
 * explained the same way in every feature: the recording check again first,
 * since the role or the plan may have been lost between the check and the
 * statement, and only then the feature's own reason.
 */
export async function recordOnFlat<R, F = never>(
  deps: Parameters<typeof recordingCheck>[0],
  propertyId: string,
  write: () => Promise<R | Missed<F>>,
): Promise<R | F | RecordingRefusal> {
  const refused = await recordingCheck(deps, propertyId)
  if (refused) {
    return refused
  }
  const result = await write()
  if (!(result instanceof Missed)) {
    return result
  }
  const lost = await recordingCheck(deps, propertyId)
  if (lost) {
    return lost
  }
  const { why } = result
  return typeof why === 'function' ? await (why as () => F | Promise<F>)() : why
}
