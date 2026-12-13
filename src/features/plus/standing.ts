// A user's standing for each flat they have access to: may they record on it,
// and if not, why (openspec: plus, "Flats covered by Plus", "The free tier's
// flat limit", "Flats over the free tier's limit"). Pure. The same rule is
// written in SQL in `server/db/plan.ts` for the writes; `standing.cases.ts`
// holds the one table of cases that both are tested against.
import type { PropertyRole } from '#/server/db/schema'
import { FREE_FLAT_LIMIT } from '#/lib/free-tier'

export interface StandingFlat {
  id: string
  role: PropertyRole
  /** Archived by this user. */
  archived: boolean
  /** Some user's Plus covers it: a Plus holder owns it. */
  covered: boolean
  /** The user's `kept_active_at` is set. */
  kept: boolean
  /** A member whose `recording_granted_at` is set; false for an owner. */
  recording: boolean
  /**
   * Some owner of the flat may record on it. Read only for a member with
   * recording rights: the owners' plan decides for them.
   */
  ownersRecord: boolean
}

export type FlatStanding =
  /** The user has Plus: an owner records. */
  | 'plus'
  /** Someone else's Plus covers it, and the user is an owner. */
  | 'covered'
  /** Counted, and the user may record on it. */
  | 'active'
  /** Counted, and the user may not record on it. */
  | 'readOnly'
  /** Archived without Plus, and no Plus covers it. */
  | 'archivedReadOnly'
  /** A 0 % share without recording rights: visibility only. */
  | 'member'
  /** A member with recording rights, and some owner may record. */
  | 'recorder'
  /** A member with recording rights, but no owner may record. */
  | 'recorderReadOnly'

export interface PlanStanding {
  flats: ReadonlyMap<string, FlatStanding>
  /** Has to pick the active flat before recording on any counted flat. */
  mustChoose: boolean
  /** How many flats count toward the limit: owned, not archived, not covered. */
  counted: number
  limit: number
  /** The user's flats some Plus covers, by id. */
  covered: ReadonlySet<string>
}

/** Whether the user may record on a flat in this standing. */
export function canRecordIn(standing: FlatStanding): boolean {
  return (
    standing === 'plus' ||
    standing === 'covered' ||
    standing === 'active' ||
    standing === 'recorder'
  )
}

export function planStanding(input: {
  hasPlus: boolean
  flats: readonly StandingFlat[]
  limit?: number
}): PlanStanding {
  const limit = input.limit ?? FREE_FLAT_LIMIT
  const counted = input.flats.filter(
    (flat) => flat.role === 'owner' && !flat.archived && !flat.covered,
  )
  const keptCount = counted.filter((flat) => flat.kept).length
  const mustChoose =
    !input.hasPlus &&
    counted.length > limit &&
    (keptCount === 0 || keptCount > limit)

  const flats = new Map<string, FlatStanding>()
  for (const flat of input.flats) {
    flats.set(flat.id, standingOf(flat))
  }
  const covered = new Set(
    input.flats.filter((flat) => flat.covered).map((flat) => flat.id),
  )
  return { flats, mustChoose, counted: counted.length, limit, covered }

  function standingOf(flat: StandingFlat): FlatStanding {
    if (flat.role !== 'owner') {
      if (!flat.recording) {
        return 'member'
      }
      return flat.ownersRecord ? 'recorder' : 'recorderReadOnly'
    }
    if (input.hasPlus) {
      return 'plus'
    }
    if (flat.covered) {
      return 'covered'
    }
    if (flat.archived) {
      return 'archivedReadOnly'
    }
    if (counted.length <= limit) {
      return 'active'
    }
    return flat.kept && keptCount >= 1 && keptCount <= limit
      ? 'active'
      : 'readOnly'
  }
}

/** A standing as plain data for a page: the flats by id. */
export interface PlanSummary {
  hasPlus: boolean
  flats: Record<string, FlatStanding>
  mustChoose: boolean
  counted: number
  limit: number
  /** The ids of the user's flats some Plus covers. */
  covered: string[]
}

export function planSummary(
  hasPlus: boolean,
  standing: PlanStanding,
): PlanSummary {
  return {
    hasPlus,
    flats: Object.fromEntries(standing.flats),
    mustChoose: standing.mustChoose,
    counted: standing.counted,
    limit: standing.limit,
    covered: [...standing.covered],
  }
}

/** Whether the user may add one more flat that counts toward the limit. */
export function mayAddFlat(summary: PlanSummary): boolean {
  return summary.hasPlus || summary.counted < summary.limit
}

/** A flat the user can choose as their active one. */
export interface ChoiceFlat {
  id: string
  streetAddress: string
}

/**
 * The counted flats to choose the active one from, by the flats' order
 * (`flats`: the user's flats with their addresses).
 */
export function choiceFlats(
  standing: Pick<PlanStanding, 'flats' | 'mustChoose'>,
  flats: readonly ChoiceFlat[],
): ChoiceFlat[] {
  if (!standing.mustChoose) {
    return []
  }
  return flats
    .filter((flat) => standing.flats.get(flat.id) === 'readOnly')
    .map(({ id, streetAddress }) => ({ id, streetAddress }))
}
