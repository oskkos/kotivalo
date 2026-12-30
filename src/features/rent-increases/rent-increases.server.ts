// A tenancy's rent increase terms: the logic behind the server functions in
// functions.ts, with its dependencies passed in so Workers tests can drive it
// (openspec: rent-increases). The rules are checked here first for the
// reason, and each write checks the recording right again in its statement.
import type { ChangeRepository } from '#/features/change-history/change.repository.server'
import {
  recordChange,
  type ChangeNotifier,
} from '#/features/change-history/record.server'
import {
  missed,
  recordOnFlat,
  type RecordingRefusal,
} from '#/features/plus/recording.server'
import type { SharingRepository } from '#/features/sharing/sharing.repository.server'
import type { TenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { addYears, isoDateInFinland, type IsoDate } from '#/lib/dates'
import type { Logger } from '#/server/log/log'
import type { KeptIndexFigure } from './index-figure.repository.server'
import type { MonthFigure } from './suggestion'
import type { RentIncreaseTerms, TermsWrite } from './terms'
import type { RentIncreaseTermsRepository } from './terms.repository.server'

export interface RentIncreaseDeps {
  /** The signed-in user. */
  userId: string
  sharing: Pick<SharingRepository, 'recordingAccess'>
  tenancies: Pick<TenancyRepository, 'get' | 'rentsFor'>
  terms: RentIncreaseTermsRepository
  /** The cost-of-living index's figures (`figuresFor`). */
  indexFigures: () => Promise<readonly KeptIndexFigure[]>
  log: Logger
  changes: ChangeRepository
  /** Tells the others of a recorded change (openspec: change-notifications). */
  notify: ChangeNotifier
  now: () => Date
}

const notFound = { ok: false, reason: 'property_not_found' } as const
const tenancyNotFound = { ok: false, reason: 'tenancy_not_found' } as const

/** How many figures a form asks for. */
export type FiguresAsked = 'none' | 'recent' | 'all'

/** The index figures a form needs, or that they could not be read. */
export type FormFigures =
  | { state: 'unavailable' }
  | {
      state: 'ready'
      /** The latest month kept. */
      latest: MonthFigure
      /** The month a year before the latest, when kept. */
      yearEarlier: MonthFigure | null
      /** What the latest rent period's increase used, when it stored it. */
      previous: MonthFigure | null
      /** Every month kept, for the terms form (`'all'` only). */
      all: MonthFigure[] | null
    }

export async function getRentIncrease(
  deps: RentIncreaseDeps,
  propertyId: string,
  tenancyId: string,
  asked: FiguresAsked,
): Promise<
  | {
      ok: true
      /** The user may record on the flat. */
      canRecord: boolean
      /** Today in Finland. */
      today: IsoDate
      terms: RentIncreaseTerms | null
      /** Null when none were asked for. */
      figures: FormFigures | null
    }
  | typeof notFound
  | typeof tenancyNotFound
> {
  const access = await deps.sharing.recordingAccess(deps.userId, propertyId)
  if (!access) {
    return notFound
  }
  const tenancy = await deps.tenancies.get(tenancyId)
  if (tenancy?.propertyId !== propertyId) {
    return tenancyNotFound
  }
  const [terms, rents] = await Promise.all([
    deps.terms.forTenancies([tenancyId]),
    deps.tenancies.rentsFor([tenancyId]),
  ])
  return {
    ok: true,
    canRecord: access.canRecord,
    today: isoDateInFinland(deps.now()),
    terms: terms[tenancyId] ?? null,
    figures:
      asked === 'none'
        ? null
        : formFigures(
            await deps.indexFigures(),
            rents[tenancyId]?.at(-1),
            asked === 'all',
          ),
  }
}

/** The figures a form uses, picked from the figures kept. */
function formFigures(
  kept: readonly KeptIndexFigure[],
  latestRent: { indexMonth?: IsoDate; indexFigure?: number } | undefined,
  all: boolean,
): FormFigures {
  const latest = kept.at(-1)
  if (latest === undefined) {
    return { state: 'unavailable' }
  }
  const yearBefore = addYears(latest.month, -1)
  return {
    state: 'ready',
    latest,
    yearEarlier: kept.find((f) => f.month === yearBefore) ?? null,
    previous:
      latestRent?.indexMonth !== undefined &&
      latestRent.indexFigure !== undefined
        ? { month: latestRent.indexMonth, figure: latestRent.indexFigure }
        : null,
    all: all ? [...kept] : null,
  }
}

/** Adds a tenancy's terms or replaces the ones it has. */
export async function setRentIncreaseTerms(
  deps: RentIncreaseDeps,
  propertyId: string,
  tenancyId: string,
  terms: TermsWrite,
): Promise<{ ok: true } | RecordingRefusal | typeof tenancyNotFound> {
  return recordOnFlat(deps, propertyId, async () => {
    const tenancy = await deps.tenancies.get(tenancyId)
    if (tenancy?.propertyId !== propertyId) {
      return tenancyNotFound
    }
    const outcome = await deps.terms.upsert(
      deps.userId,
      propertyId,
      tenancyId,
      terms,
      deps.now(),
    )
    if (outcome === null) {
      return missed(tenancyNotFound)
    }
    await recordChange(
      deps,
      outcome === 'added'
        ? 'rent_increase.terms_added'
        : 'rent_increase.terms_edited',
      { subjectId: tenancyId, propertyId, tenancyId },
    )
    return { ok: true as const }
  })
}

/** Removes a tenancy's terms; a tenancy without terms is left as it is. */
export async function removeRentIncreaseTerms(
  deps: RentIncreaseDeps,
  propertyId: string,
  tenancyId: string,
): Promise<{ ok: true } | RecordingRefusal | typeof tenancyNotFound> {
  return recordOnFlat(deps, propertyId, async () => {
    const tenancy = await deps.tenancies.get(tenancyId)
    if (tenancy?.propertyId !== propertyId) {
      return tenancyNotFound
    }
    if ((await deps.terms.forTenancies([tenancyId]))[tenancyId] === undefined) {
      return { ok: true as const }
    }
    const removed = await deps.terms.remove(deps.userId, propertyId, tenancyId)
    if (!removed) {
      return missed(tenancyNotFound)
    }
    await recordChange(deps, 'rent_increase.terms_removed', {
      subjectId: tenancyId,
      propertyId,
      tenancyId,
    })
    return { ok: true as const }
  })
}
