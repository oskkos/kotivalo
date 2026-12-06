// Kotivalo Plus: the logic behind the server functions in functions.ts, with
// its dependencies passed in so Workers tests can drive it (openspec: plus).
import type { AlertReason } from '#/lib/reasons'
import { storageLimit } from '#/server/files/quota'
import type { Logger } from '#/server/log/log'
import type { PlanRepository } from './plan.repository.server'

export interface PlusDeps {
  /** The signed-in user. */
  userId: string
  plans: PlanRepository
  log: Logger
  now: () => Date
}

/** What the account page's Kotivalo Plus card shows. */
export interface PlanStatus {
  hasPlus: boolean
  /** The flats that count toward the free tier's limit. */
  counted: number
  limit: number
  /** Bytes counted toward the storage quota, and the quota. */
  usedBytes: number
  limitBytes: number
}

export async function getPlanStatus(deps: PlusDeps): Promise<PlanStatus> {
  const [summary, usedBytes] = await Promise.all([
    deps.plans.summary(deps.userId),
    deps.plans.usedBytes(deps.userId),
  ])
  return {
    hasPlus: summary.hasPlus,
    counted: summary.counted,
    limit: summary.limit,
    usedBytes,
    limitBytes: storageLimit(summary.hasPlus),
  }
}

/**
 * Keeps the flat active while the user has to choose (spec: "Choosing the
 * active flat"); refused once the choice is made, or for a flat that doesn't
 * count.
 */
export async function chooseActiveFlat(
  deps: PlusDeps,
  propertyId: string,
): Promise<
  | { ok: true }
  | { ok: false; reason: Extract<AlertReason, 'active_flat_choice_closed'> }
> {
  if (!(await deps.plans.chooseActive(deps.userId, propertyId, deps.now()))) {
    deps.log.warn('plus.choice_refused', { propertyId })
    return { ok: false, reason: 'active_flat_choice_closed' }
  }
  deps.log.info('plus.active_flat_chosen', { propertyId })
  return { ok: true }
}
