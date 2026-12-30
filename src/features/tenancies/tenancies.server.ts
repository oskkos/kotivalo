// Tenancies: the logic behind the server functions in functions.ts, with its
// dependencies passed in so Workers tests can drive it (openspec:
// tenancies). The rules are checked here first for the reason, and each
// write checks the owner role and the overlap again in its statement. The
// tenant's details are never logged.
import type { ChangeRepository } from '#/features/change-history/change.repository.server'
import {
  recordChange,
  type ChangeNotifier,
} from '#/features/change-history/record.server'
import { missed, recordOnFlat } from '#/features/plus/recording.server'
import type {
  DepositReturn,
  DepositReturnRepository,
} from '#/features/deposits/deposit-return.repository.server'
import type {
  DocumentRepository,
  DocumentRow,
} from '#/features/documents/document.repository.server'
import type { OwnershipRepository } from '#/features/ownership/ownership.repository.server'
import type { Property } from '#/features/properties/property'
import type { PropertyRepository } from '#/features/properties/property.repository.server'
import {
  withTenancyPeriods,
  type TenancyWithPeriods,
} from '#/features/properties/property-data.server'
import type {
  MonthException,
  Period,
} from '#/features/recurring-amounts/periods'
import type { SharingRepository } from '#/features/sharing/sharing.repository.server'
import { isoDateInFinland, type IsoDate } from '#/lib/dates'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import type { NoticeGiver, PropertyRole } from '#/server/db/schema'
import type { Logger } from '#/server/log/log'
import { validateEnding } from './notice'
import { overlaps, paymentsOutside, validateTenancyDates } from './rules'
import { rentExceptionsOutside, stayInside } from './inside'
import {
  fillsBeforeFirst,
  validateRentDate,
  validateTenancyPeriodDate,
} from './rent'
import { neverHadCharges } from '#/features/recurring-amounts/charges'
import { checkMonthException } from '#/features/recurring-amounts/exceptions'
import type { RecurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import { MAX_AMOUNT } from '#/features/recurring-amounts/schemas'
import { MAX_CHARGE_DESCRIPTION } from '#/lib/charge-fields'
import type { ChargeBasis, ChargeKind } from '#/server/db/schema'
import { offeredFees, type FeeOfTenancy } from './fees'
import type { RentIncreaseTerms } from '#/features/rent-increases/terms'
import type { RentIncreaseTermsRepository } from '#/features/rent-increases/terms.repository.server'
import type { MonthFigure } from '#/features/rent-increases/suggestion'
import { MAX_OCCUPANTS } from './schemas'
import type { Tenant } from '#/lib/tenant-names'
import { usualRent } from './month'
import { currentTenancy, flatStatus } from './status'
import type {
  Ending,
  Tenancy,
  TenancyFields,
  TenancyRepository,
} from './tenancy.repository.server'

export interface TenancyDeps {
  /** The signed-in user. */
  userId: string
  tenancies: TenancyRepository
  depositReturns: DepositReturnRepository
  documents: DocumentRepository
  properties: PropertyRepository
  ownership: OwnershipRepository
  /** The flat's charge periods, for "Pointing to the charges after adding a tenant". */
  amounts: RecurringAmountRepository
  sharing: SharingRepository
  log: Logger
  changes: ChangeRepository
  /** Tells the others of a recorded change (openspec: change-notifications). */
  notify: ChangeNotifier
  /** What the leases say about rent increases, for the card. */
  increaseTerms: Pick<RentIncreaseTermsRepository, 'forTenancies'>
  /** The cost-of-living index's figures, for "The index figure an increase used". */
  indexFigures: () => Promise<readonly MonthFigure[]>
  now: () => Date
}

interface Failure<R extends FieldReason | AlertReason = AlertReason> {
  ok: false
  reason: R
}

const notFound = {
  ok: false,
  reason: 'property_not_found',
} as const satisfies Failure
const tenancyNotFound = {
  ok: false,
  reason: 'tenancy_not_found',
} as const satisfies Failure
const fail = <R extends FieldReason | AlertReason>(reason: R): Failure<R> => ({
  ok: false,
  reason,
})

export interface TenancyView {
  role: PropertyRole
  /** A member with recording rights (openspec: sharing). */
  recording: boolean
  /**
   * The user may record on the flat: an owner within their plan, or a member
   * with recording rights within the owners' plan (plus).
   */
  canRecord: boolean
  property: Property
  /** Today in Finland. */
  today: IsoDate
  /** Newest first, each with its periods. */
  tenancies: TenancyWithPeriods[]
}

async function ownershipStart(
  deps: TenancyDeps,
  propertyId: string,
): Promise<IsoDate | undefined> {
  const { periods } = await deps.ownership.history(propertyId)
  return periods.at(-1)?.validFrom
}

const today = (deps: TenancyDeps) => isoDateInFinland(deps.now())

/**
 * The flat's tenancies with their rents, occupants and tenant fees, or
 * undefined without access.
 */
async function loadView(
  deps: TenancyDeps,
  propertyId: string,
): Promise<TenancyView | undefined> {
  const [access, property, tenancies] = await Promise.all([
    deps.sharing.recordingAccess(deps.userId, propertyId),
    deps.properties.findForUser(deps.userId, propertyId),
    deps.tenancies.forProperty(propertyId),
  ])
  if (!access || !property) {
    return undefined
  }
  const { role, recording, canRecord } = access
  return {
    role,
    recording,
    canRecord,
    property,
    today: today(deps),
    tenancies: await withTenancyPeriods(deps, tenancies),
  }
}

/** The flat's tenancies, for everyone with access. */
export async function getTenancies(
  deps: TenancyDeps,
  propertyId: string,
): Promise<
  | ({
      ok: true
      /** The leases naming the current tenancy, newest first. */
      leases: DocumentRow[]
      /** Each tenancy's deposit return, if recorded. */
      depositReturns: Partial<Record<string, DepositReturn>>
      /** The flat has never had a maintenance or financing charge. */
      neverHadCharges: boolean
      /** The current tenancy's rent increase terms. */
      increaseTerms: RentIncreaseTerms | null
    } & TenancyView)
  | typeof notFound
> {
  const view = await loadView(deps, propertyId)
  if (!view) {
    return notFound
  }
  const current = currentTenancy(view.tenancies, view.today)
  const [leases, returns, charges, terms] = await Promise.all([
    current ? deps.documents.leasesOfTenancy(current.id) : [],
    deps.depositReturns.forTenancies(view.tenancies.map((t) => t.id)),
    deps.amounts.forProperty(propertyId),
    deps.increaseTerms.forTenancies(current ? [current.id] : []),
  ])
  return {
    ok: true,
    ...view,
    leases,
    increaseTerms: current ? (terms[current.id] ?? null) : null,
    depositReturns: Object.fromEntries(returns.map((r) => [r.tenancyId, r])),
    neverHadCharges: neverHadCharges({
      maintenance: charges.amounts.maintenance_charge,
      financing: charges.financingCharges,
    }),
  }
}

/** What the new tenant form needs: the tenancies with their periods and the limits. */
export async function getNewTenancyOptions(
  deps: TenancyDeps,
  propertyId: string,
): Promise<
  | ({
      ok: true
      ownershipStart: IsoDate
    } & TenancyView)
  | typeof notFound
> {
  const [view, start] = await Promise.all([
    loadView(deps, propertyId),
    ownershipStart(deps, propertyId),
  ])
  if (!view || start === undefined) {
    return notFound
  }
  return {
    ok: true,
    role: view.role,
    recording: view.recording,
    canRecord: view.canRecord,
    property: view.property,
    today: view.today,
    tenancies: view.tenancies,
    ownershipStart: start,
  }
}

/** A tenancy of the flat, for correcting or ending it. */
export async function getTenancy(
  deps: TenancyDeps,
  propertyId: string,
  tenancyId: string,
): Promise<
  | {
      ok: true
      role: PropertyRole
      /** A member with recording rights (openspec: sharing). */
      recording: boolean
      /**
       * The user may record on the flat: an owner within their plan, or a
       * member with recording rights within the owners' plan.
       */
      canRecord: boolean
      property: Property
      today: IsoDate
      tenancy: Tenancy
      /** The tenancy's version, sent back with a correction. */
      version: number
      /** The tenancy's rent periods, oldest first. */
      rents: readonly Period<number>[]
      /** The tenancy's one-off rent months, oldest first. */
      rentExceptions: readonly MonthException[]
      /** The tenancy's occupants periods, oldest first. */
      occupants: readonly Period<number>[]
      /** The tenancy's tenant fees. */
      fees: readonly FeeOfTenancy[]
      /** The flat's other tenancies, for the form's checks. */
      others: Tenancy[]
      /** The tenancy's deposit return, if recorded. */
      depositReturn: DepositReturn | undefined
      ownershipStart: IsoDate
    }
  | typeof notFound
  | typeof tenancyNotFound
> {
  // Before the tenancy itself (`versionOf`).
  const version = await deps.tenancies.versionOf(tenancyId)
  const [access, property, tenancies, start] = await Promise.all([
    deps.sharing.recordingAccess(deps.userId, propertyId),
    deps.properties.findForUser(deps.userId, propertyId),
    deps.tenancies.forProperty(propertyId),
    ownershipStart(deps, propertyId),
  ])
  if (!access || !property || start === undefined) {
    return notFound
  }
  const { role, recording, canRecord } = access
  const tenancy = tenancies.find((t) => t.id === tenancyId)
  if (!tenancy || version === undefined) {
    return tenancyNotFound
  }
  const [[periods], depositReturn] = await Promise.all([
    withTenancyPeriods(deps, [tenancy]),
    deps.depositReturns.forTenancy(tenancyId),
  ])
  return {
    ok: true,
    role,
    recording,
    canRecord,
    property,
    today: today(deps),
    tenancy,
    version,
    depositReturn,
    rents: periods.rent,
    rentExceptions: periods.rentExceptions,
    occupants: periods.occupants,
    fees: periods.fees,
    others: tenancies.filter((t) => t.id !== tenancyId),
    ownershipStart: start,
  }
}

/**
 * The page of one tenancy (openspec: tenancies, "The page of another
 * tenancy"): `getTenancy()` with the tenancy's leases and whether it is the
 * flat's current one, for everyone with access.
 */
export async function getTenancyPage(
  deps: TenancyDeps,
  propertyId: string,
  tenancyId: string,
) {
  const result = await getTenancy(deps, propertyId, tenancyId)
  if (!result.ok) {
    return result
  }
  const [leases, terms] = await Promise.all([
    deps.documents.leasesOfTenancy(tenancyId),
    deps.increaseTerms.forTenancies([tenancyId]),
  ])
  const current = currentTenancy(
    [result.tenancy, ...result.others],
    result.today,
  )
  return {
    ...result,
    leases,
    increaseTerms: terms[tenancyId] ?? null,
    isCurrent: current?.id === tenancyId,
  }
}

export async function createTenancy(
  deps: TenancyDeps,
  propertyId: string,
  fields: TenancyFields,
  /** The monthly rent in cents, the tenancy's first rent from its start. */
  rent: number,
  /** The persons living in the flat, from the tenancy's start. */
  occupants: number,
  /** An earlier tenancy's ending, recorded with it. */
  ending?: Ending,
  /** Fees of the previous tenancy to continue, by id. */
  copyFeeIds: readonly string[] = [],
): Promise<
  { ok: true; tenancyId: string } | Failure<FieldReason | AlertReason>
> {
  return recordOnFlat(deps, propertyId, async () => {
    const [start, others] = await Promise.all([
      ownershipStart(deps, propertyId),
      deps.tenancies.forProperty(propertyId),
    ])
    if (start === undefined) {
      return notFound
    }
    const day = today(deps)
    // The ending first: its reasons say more than the overlap or the end
    // before the start that a wrong ending would also cause.
    const problem =
      (ending ? validateEnding(fields, ending, day) : undefined) ??
      validateTenancyDates(
        { ...fields, validTo: ending?.lastDay ?? fields.termEnd },
        { today: day, ownershipStart: start, others },
      )
    if (problem) {
      return fail(problem)
    }
    // Only fees the form offered: the previous tenancy's, not ended.
    let copied: Parameters<TenancyRepository['createWithRent']>[7] = []
    if (copyFeeIds.length > 0) {
      const feesById = await deps.tenancies.feesFor(others.map((t) => t.id))
      const offered = offeredFees(
        others.map((t) => ({ ...t, fees: feesById[t.id] ?? [] })),
        fields.validFrom,
      )
      const wanted = copyFeeIds.map((id) =>
        offered.find((o) => o.fee.id === id),
      )
      if (wanted.some((o) => o === undefined)) {
        return fail('tenant_fee_not_found')
      }
      copied = wanted.flatMap((o) =>
        o
          ? [
              {
                kind: o.fee.kind,
                basis: o.fee.basis,
                description: o.fee.description,
                amount: o.amount,
              },
            ]
          : [],
      )
    }
    const created = await deps.tenancies.createWithRent(
      deps.userId,
      propertyId,
      fields,
      rent,
      deps.now(),
      ending,
      occupants,
      copied,
    )
    if (created.outcome === 'overlaps') {
      return missed(fail('tenancy_overlaps'))
    }
    await recordChange(deps, 'tenancy.created', {
      subjectId: created.id,
      propertyId,
      tenancyId: created.id,
      contractType: fields.contractType,
      ended: ending !== undefined,
    })
    return { ok: true as const, tenancyId: created.id }
  })
}

/**
 * Corrects a tenancy's details (openspec: "Correcting a tenancy"). `readVersion`
 * is the version the form was opened on: a tenancy changed since is refused,
 * because the correction replaces its whole list of tenants.
 */
export async function updateTenancy(
  deps: TenancyDeps,
  propertyId: string,
  tenancyId: string,
  fields: TenancyFields,
  readVersion?: number,
): Promise<{ ok: true } | Failure<FieldReason | AlertReason>> {
  return recordOnFlat(deps, propertyId, async () => {
    const version = await deps.tenancies.versionOf(tenancyId)
    const [start, tenancies] = await Promise.all([
      ownershipStart(deps, propertyId),
      deps.tenancies.forProperty(propertyId),
    ])
    const existing = tenancies.find((t) => t.id === tenancyId)
    if (!existing || start === undefined) {
      return tenancyNotFound
    }
    if (readVersion !== undefined && readVersion !== version) {
      return fail('tenancy_changed')
    }
    // An ending already recorded keeps its last day; otherwise the term's.
    const validTo =
      existing.noticeGivenBy === null ? fields.termEnd : existing.validTo
    const problem = validateTenancyDates(
      { ...fields, validTo },
      {
        today: today(deps),
        ownershipStart: start,
        others: tenancies.filter((t) => t.id !== tenancyId),
      },
    )
    if (problem) {
      return fail(problem)
    }
    // A recorded ending must still fit the corrected contract: its type, start,
    // contract date (the landlord's notice period) and term.
    if (
      existing.noticeGivenBy !== null &&
      existing.noticeDate !== null &&
      validTo !== null &&
      validateEnding(
        fields,
        {
          noticeGivenBy: existing.noticeGivenBy,
          noticeDate: existing.noticeDate,
          lastDay: validTo,
        },
        today(deps),
      )
    ) {
      return fail('tenancy_correction_conflicts_ending')
    }
    // A recorded deposit return keeps the deposit and the last rent day.
    const depositReturn = await deps.depositReturns.forTenancy(tenancyId)
    if (depositReturn) {
      const kept = depositReturn.rentKept + depositReturn.damageKept
      if ((fields.deposit ?? 0) < kept) {
        return fail('deposit_below_kept')
      }
      if (validTo === null || validTo > depositReturn.returnedOn) {
        return fail('tenancy_has_deposit_return')
      }
    }
    const [paymentMonths, periods] = await Promise.all([
      deps.tenancies.paymentMonths(tenancyId),
      deps.tenancies.periodsOf(tenancyId),
    ])
    // The payments, the rent, the occupants and the fees stay inside the
    // tenancy: their first periods follow the start, and none starts after the
    // last day.
    const inside = stayInside(
      { validFrom: existing.validFrom, paymentMonths, ...periods },
      { validFrom: fields.validFrom, validTo },
    )
    if (!inside.ok) {
      return fail(inside.reason)
    }
    const updated = await deps.tenancies.update(
      deps.userId,
      propertyId,
      tenancyId,
      fields,
      {
        validTo,
        expectedValidTo: existing.validTo,
        expectedVersion: version,
        firstRent: inside.moves.rent,
        firstOccupants: inside.moves.occupants,
        firstFees: inside.moves.fees,
      },
      deps.now(),
    )
    if (!updated) {
      // A payment recorded meanwhile is the likelier cause than a removal.
      const [now, oneOffs, versionNow] = await Promise.all([
        deps.tenancies.paymentMonths(tenancyId),
        deps.tenancies.rentExceptionsFor([tenancyId]),
        deps.tenancies.versionOf(tenancyId),
      ])
      return missed(
        paymentsOutside(now, fields.validFrom, validTo)
          ? fail('tenancy_has_payments_outside')
          : rentExceptionsOutside(
                oneOffs[tenancyId] ?? [],
                fields.validFrom,
                validTo,
              )
            ? fail('tenancy_rent_exception_outside')
            : versionNow !== undefined && versionNow !== version
              ? fail('tenancy_changed')
              : tenancyNotFound,
      )
    }
    await recordChange(deps, 'tenancy.updated', {
      subjectId: tenancyId,
      propertyId,
      tenancyId,
    })
    return { ok: true as const }
  })
}

/**
 * Marks a tenancy's contract made on `date` (openspec: "Marking a tenancy's
 * contract made"). The write applies only while the contract is not made, so
 * a mark made meanwhile by another owner is refused, not overwritten.
 */
export async function markContractMade(
  deps: TenancyDeps,
  propertyId: string,
  tenancyId: string,
  date: IsoDate,
): Promise<{ ok: true } | Failure<FieldReason | AlertReason>> {
  return recordOnFlat(deps, propertyId, async () => {
    const existing = await deps.tenancies.get(tenancyId)
    if (existing?.propertyId !== propertyId) {
      return tenancyNotFound
    }
    if (date > today(deps)) {
      return fail('tenancy_contract_made_in_future')
    }
    // The date decides the landlord's notice period, so a recorded ending must
    // still fit it, as in a correction. A made contract is refused below.
    if (
      existing.contractMade === null &&
      existing.noticeGivenBy !== null &&
      existing.noticeDate !== null &&
      existing.validTo !== null &&
      validateEnding(
        { ...existing, contractMade: date },
        {
          noticeGivenBy: existing.noticeGivenBy,
          noticeDate: existing.noticeDate,
          lastDay: existing.validTo,
        },
        today(deps),
      )
    ) {
      return fail('tenancy_correction_conflicts_ending')
    }
    const marked = await deps.tenancies.markContractMade(
      deps.userId,
      propertyId,
      tenancyId,
      date,
      deps.now(),
    )
    if (!marked) {
      return missed(async () => {
        const now = await deps.tenancies.get(tenancyId)
        if (now?.propertyId !== propertyId) {
          return tenancyNotFound
        }
        return fail('tenancy_contract_already_made')
      })
    }
    await recordChange(deps, 'tenancy.contract_made', {
      subjectId: tenancyId,
      propertyId,
      tenancyId,
    })
    return { ok: true as const }
  })
}

interface EndingInput {
  noticeGivenBy: NoticeGiver
  noticeDate: IsoDate
  lastDay: IsoDate
}

/**
 * The checks an ending and its correction share: the rules of an ending
 * ("Ending a tenancy", "Ending a fixed-term tenancy early"), then the
 * tenancy's payments, one-off rents and periods inside the new last day.
 */
async function checkEnding(
  deps: TenancyDeps,
  tenancy: Tenancy,
  ending: EndingInput,
): Promise<Failure<FieldReason | AlertReason> | undefined> {
  const problem = validateEnding(tenancy, ending, today(deps))
  if (problem) {
    return fail(problem)
  }
  const [paymentMonths, periods] = await Promise.all([
    deps.tenancies.paymentMonths(tenancy.id),
    deps.tenancies.periodsOf(tenancy.id),
  ])
  const inside = stayInside(
    { validFrom: tenancy.validFrom, paymentMonths, ...periods },
    { validFrom: tenancy.validFrom, validTo: ending.lastDay },
  )
  return inside.ok ? undefined : fail(inside.reason)
}

/**
 * Why a guarded ending write applied nothing: a payment or a one-off rent
 * saved since the check, or else `otherwise`.
 */
async function missedEnding(
  deps: TenancyDeps,
  tenancy: Tenancy,
  lastDay: IsoDate,
  otherwise: () => Promise<Failure<FieldReason | AlertReason>>,
): Promise<Failure<FieldReason | AlertReason>> {
  const [months, oneOffs] = await Promise.all([
    deps.tenancies.paymentMonths(tenancy.id),
    deps.tenancies.rentExceptionsFor([tenancy.id]),
  ])
  if (paymentsOutside(months, tenancy.validFrom, lastDay)) {
    return fail('tenancy_has_payments_outside')
  }
  if (
    rentExceptionsOutside(oneOffs[tenancy.id] ?? [], tenancy.validFrom, lastDay)
  ) {
    return fail('tenancy_rent_exception_outside')
  }
  return otherwise()
}

export async function endTenancy(
  deps: TenancyDeps,
  propertyId: string,
  tenancyId: string,
  ending: EndingInput,
): Promise<{ ok: true } | Failure<FieldReason | AlertReason>> {
  return recordOnFlat(deps, propertyId, async () => {
    const existing = await deps.tenancies.get(tenancyId)
    if (existing?.propertyId !== propertyId) {
      return tenancyNotFound
    }
    if (existing.noticeGivenBy !== null) {
      return fail('tenancy_already_ending')
    }
    const refused = await checkEnding(deps, existing, ending)
    if (refused) {
      return refused
    }
    const ended = await deps.tenancies.end(
      deps.userId,
      propertyId,
      tenancyId,
      ending,
      deps.now(),
    )
    if (!ended) {
      return missed(() =>
        missedEnding(deps, existing, ending.lastDay, () =>
          Promise.resolve(fail('tenancy_already_ending')),
        ),
      )
    }
    await recordChange(deps, 'tenancy.ended', {
      subjectId: tenancyId,
      propertyId,
      tenancyId,
      noticeGivenBy: ending.noticeGivenBy,
    })
    return { ok: true as const }
  })
}

/**
 * Corrects a recorded ending: who gave notice, the notice date and the last
 * rent day, before or after the last day (openspec: tenancies, "Correcting an
 * ending"). Stored in place; the checks of ending a tenancy, plus no overlap
 * with the flat's other tenancies and a last day not after a deposit return.
 */
export async function correctTenancyEnding(
  deps: TenancyDeps,
  propertyId: string,
  tenancyId: string,
  ending: EndingInput,
): Promise<{ ok: true } | Failure<FieldReason | AlertReason>> {
  return recordOnFlat(deps, propertyId, async () => {
    const tenancies = await deps.tenancies.forProperty(propertyId)
    const existing = tenancies.find((t) => t.id === tenancyId)
    if (!existing) {
      return tenancyNotFound
    }
    const recorded = existing.validTo
    if (existing.noticeGivenBy === null || recorded === null) {
      return fail('tenancy_not_ending')
    }
    const problem = validateEnding(existing, ending, today(deps))
    if (problem) {
      return fail(problem)
    }
    const span = { from: existing.validFrom, to: ending.lastDay }
    if (
      tenancies.some(
        (t) =>
          t.id !== tenancyId &&
          overlaps(span, { from: t.validFrom, to: t.validTo }),
      )
    ) {
      return fail('tenancy_overlaps')
    }
    const depositReturn = await deps.depositReturns.forTenancy(tenancyId)
    if (depositReturn && ending.lastDay > depositReturn.returnedOn) {
      return fail('tenancy_has_deposit_return')
    }
    const refused = await checkEnding(deps, existing, ending)
    if (refused) {
      return refused
    }
    const corrected = await deps.tenancies.correctEnding(
      deps.userId,
      propertyId,
      tenancyId,
      ending,
      { validFrom: existing.validFrom, validTo: recorded },
      deps.now(),
    )
    if (!corrected) {
      return missed(() =>
        missedEnding(deps, existing, ending.lastDay, async () => {
          const now = await deps.tenancies.forProperty(propertyId)
          const again = now.find((t) => t.id === tenancyId)
          if (again?.noticeGivenBy == null) {
            return fail('tenancy_not_ending')
          }
          // An overlap only when one exists; otherwise someone changed the
          // tenancy meanwhile, and its page asks for a reload.
          const span = { from: again.validFrom, to: ending.lastDay }
          return now.some(
            (t) =>
              t.id !== tenancyId &&
              overlaps(span, { from: t.validFrom, to: t.validTo }),
          )
            ? fail('tenancy_overlaps')
            : tenancyNotFound
        }),
      )
    }
    await recordChange(deps, 'tenancy.ending_corrected', {
      subjectId: tenancyId,
      propertyId,
      tenancyId,
    })
    return { ok: true as const }
  })
}

/**
 * Removes a tenancy added by mistake, whatever its dates. Money blocks it: a
 * deposit return first (deleting it also deletes the rent it kept), then rent
 * payments.
 */
export async function removeTenancy(
  deps: TenancyDeps,
  propertyId: string,
  tenancyId: string,
): Promise<{ ok: true } | Failure> {
  return recordOnFlat(deps, propertyId, async () => {
    const blocked = async (): Promise<Failure | null> => {
      const [existing, depositReturn, months] = await Promise.all([
        deps.tenancies.get(tenancyId),
        deps.depositReturns.forTenancy(tenancyId),
        deps.tenancies.paymentMonths(tenancyId),
      ])
      if (existing?.propertyId !== propertyId) {
        return tenancyNotFound
      }
      if (depositReturn) {
        return fail('tenancy_remove_has_deposit_return')
      }
      return months.length > 0 ? fail('tenancy_has_payments') : null
    }
    const refused = await blocked()
    if (refused) {
      return refused
    }
    const removed = await deps.tenancies.removeMistaken(
      deps.userId,
      propertyId,
      tenancyId,
    )
    if (!removed) {
      return missed(async () => (await blocked()) ?? tenancyNotFound)
    }
    await recordChange(deps, 'tenancy.removed', {
      subjectId: tenancyId,
      propertyId,
      tenancyId,
    })
    return { ok: true as const }
  })
}

export async function cancelTenancyEnding(
  deps: TenancyDeps,
  propertyId: string,
  tenancyId: string,
): Promise<{ ok: true } | Failure<FieldReason | AlertReason>> {
  return recordOnFlat(deps, propertyId, async () => {
    const tenancies = await deps.tenancies.forProperty(propertyId)
    const existing = tenancies.find((t) => t.id === tenancyId)
    if (!existing) {
      return tenancyNotFound
    }
    const lastDay = existing.validTo
    if (existing.noticeGivenBy === null || lastDay === null) {
      return fail('tenancy_not_ending')
    }
    if (lastDay < today(deps)) {
      return fail('tenancy_already_ended')
    }
    if (await deps.depositReturns.forTenancy(tenancyId)) {
      return fail('tenancy_has_deposit_return')
    }
    const restored = { from: existing.validFrom, to: existing.termEnd }
    const later = tenancies.some(
      (t) =>
        t.id !== tenancyId &&
        t.validFrom > lastDay &&
        (restored.to === null || t.validFrom <= restored.to),
    )
    if (later) {
      return fail('tenancy_cancel_later_tenancy')
    }
    const cancelled = await deps.tenancies.cancelEnding(
      deps.userId,
      propertyId,
      existing,
      deps.now(),
    )
    if (!cancelled) {
      return missed(fail('tenancy_cancel_later_tenancy'))
    }
    await recordChange(deps, 'tenancy.ending_cancelled', {
      subjectId: tenancyId,
      propertyId,
      tenancyId,
    })
    return { ok: true as const }
  })
}

const changedMeanwhile = fail('amount_changed')

/**
 * Sets a tenancy's rent from a date (openspec: tenancies, "Changing a
 * tenancy's rent"): a new period, or a correction on a period's start.
 */
export async function setTenancyRent(
  deps: TenancyDeps,
  propertyId: string,
  tenancyId: string,
  change: { amount: number; from: IsoDate; indexMonth?: string | undefined },
): Promise<{ ok: true } | Failure<FieldReason | AlertReason>> {
  return recordOnFlat(deps, propertyId, async () => {
    const tenancy = await deps.tenancies.get(tenancyId)
    if (tenancy?.propertyId !== propertyId) {
      return tenancyNotFound
    }
    const rents = (await deps.tenancies.rentsFor([tenancyId]))[tenancyId] ?? []
    const starts = rents.map((rent) => rent.validFrom)
    const firstStart = starts.at(0)
    const latestStart = starts.at(-1)
    const corrects = starts.includes(change.from)
    const problem = validateRentDate(change.from, { tenancy, starts })
    if (problem) {
      return fail(problem)
    }
    const fills = fillsBeforeFirst(change.from, firstStart)
    const index =
      change.indexMonth === undefined || corrects || fills
        ? undefined
        : await indexUsed(deps, `${change.indexMonth}-01`)
    const set = await deps.tenancies.setRent({
      actorId: deps.userId,
      propertyId,
      tenancyId,
      amount: change.amount,
      from: change.from,
      latestStart: latestStart ?? null,
      corrects,
      ...(fills && { firstStart }),
      ...(index && { index }),
    })
    if (!set) {
      return missed(changedMeanwhile)
    }
    await recordChange(
      deps,
      corrects ? 'tenancy.rent_corrected' : 'tenancy.rent_changed',
      { subjectId: tenancyId, propertyId, tenancyId },
    )
    return { ok: true as const }
  })
}

/**
 * The kept figure of the month the suggestion used, or none when it isn't
 * kept: the rent is then saved without one.
 */
async function indexUsed(
  deps: TenancyDeps,
  month: IsoDate,
): Promise<{ month: IsoDate; figure: number } | undefined> {
  return (await deps.indexFigures()).find((f) => f.month === month)
}

/**
 * Sets a one-off rent for a month of a tenancy, replacing the one it has
 * (openspec: tenancies, "A one-off rent for a month"). The rent periods stay
 * as they are.
 */
export async function setTenancyRentException(
  deps: TenancyDeps,
  propertyId: string,
  tenancyId: string,
  set: {
    /** `YYYY-MM`. */
    month: string
    amount: number
    note: string | null
  },
): Promise<{ ok: true } | Failure<FieldReason | AlertReason>> {
  return recordOnFlat(deps, propertyId, async () => {
    const tenancy = await deps.tenancies.get(tenancyId)
    if (tenancy?.propertyId !== propertyId) {
      return tenancyNotFound
    }
    const periods = await deps.tenancies.periodsOf(tenancyId)
    const usual = usualRent(tenancy, periods.rent, set.month)
    const problem = checkMonthException(usual, set.amount)
    if (problem) {
      return fail(problem)
    }
    const applied = await deps.tenancies.setRentException({
      actorId: deps.userId,
      propertyId,
      tenancyId,
      month: set.month,
      amount: set.amount,
      note: set.note,
    })
    if (!applied) {
      return missed(changedMeanwhile)
    }
    await recordChange(deps, 'tenancy.rent_exception_set', {
      subjectId: tenancyId,
      propertyId,
      tenancyId,
      month: set.month,
    })
    return { ok: true as const }
  })
}

/** Removes a tenancy's one-off rent: the rent periods' amount applies again. */
export async function removeTenancyRentException(
  deps: TenancyDeps,
  propertyId: string,
  tenancyId: string,
  exceptionId: string,
): Promise<{ ok: true } | Failure> {
  return recordOnFlat(deps, propertyId, async () => {
    const notFoundException = fail('month_exception_not_found')
    const tenancy = await deps.tenancies.get(tenancyId)
    if (tenancy?.propertyId !== propertyId) {
      return notFoundException
    }
    const found = (
      (await deps.tenancies.rentExceptionsFor([tenancyId]))[tenancyId] ?? []
    ).find((e) => e.id === exceptionId)
    if (!found) {
      return notFoundException
    }
    const removed = await deps.tenancies.removeRentException({
      actorId: deps.userId,
      propertyId,
      tenancyId,
      id: exceptionId,
    })
    if (!removed) {
      return missed(notFoundException)
    }
    await recordChange(deps, 'tenancy.rent_exception_removed', {
      subjectId: tenancyId,
      propertyId,
      tenancyId,
      month: found.month,
    })
    return { ok: true as const }
  })
}

/**
 * Undoes a tenancy's latest rent change (openspec: tenancies, "Undoing a
 * tenancy's rent change"). The first rent stays: there is nothing to undo
 * with fewer than two periods.
 */
export async function undoTenancyRent(
  deps: TenancyDeps,
  propertyId: string,
  tenancyId: string,
): Promise<{ ok: true } | Failure> {
  return recordOnFlat(deps, propertyId, async () => {
    const tenancy = await deps.tenancies.get(tenancyId)
    if (tenancy?.propertyId !== propertyId) {
      return tenancyNotFound
    }
    const rents = (await deps.tenancies.rentsFor([tenancyId]))[tenancyId] ?? []
    const latest = rents.at(-1)
    const previous = rents.at(-2)
    if (!latest || !previous) {
      return fail('amount_nothing_to_undo')
    }
    const undone = await deps.tenancies.undoLatestRent({
      actorId: deps.userId,
      propertyId,
      tenancyId,
      latestStart: latest.validFrom,
      previousStart: previous.validFrom,
    })
    if (!undone) {
      return missed(changedMeanwhile)
    }
    await recordChange(deps, 'tenancy.rent_change_undone', {
      subjectId: tenancyId,
      propertyId,
      tenancyId,
    })
    return { ok: true as const }
  })
}

/**
 * Sets a tenancy's occupants from a date (openspec: tenancies, "Changing the
 * occupants"): a new period, or a correction on the latest period's start.
 */
export async function setTenancyOccupants(
  deps: TenancyDeps,
  propertyId: string,
  tenancyId: string,
  change: { persons: number; from: IsoDate },
): Promise<{ ok: true } | Failure<FieldReason | AlertReason>> {
  return recordOnFlat(deps, propertyId, async () => {
    const tenancy = await deps.tenancies.get(tenancyId)
    if (tenancy?.propertyId !== propertyId) {
      return tenancyNotFound
    }
    if (
      !Number.isInteger(change.persons) ||
      change.persons < 1 ||
      change.persons > MAX_OCCUPANTS
    ) {
      return fail('occupants_invalid')
    }
    const periods =
      (await deps.tenancies.occupantsFor([tenancyId]))[tenancyId] ?? []
    const latestStart = periods.at(-1)?.validFrom
    const problem = validateTenancyPeriodDate(change.from, {
      tenancy,
      latestStart,
    })
    if (problem) {
      return fail(problem)
    }
    const corrects = latestStart === change.from
    const set = await deps.tenancies.setOccupants({
      actorId: deps.userId,
      propertyId,
      tenancyId,
      persons: change.persons,
      from: change.from,
      latestStart: latestStart ?? null,
      corrects,
    })
    if (!set) {
      return missed(changedMeanwhile)
    }
    await recordChange(
      deps,
      corrects ? 'tenancy.occupants_corrected' : 'tenancy.occupants_changed',
      { subjectId: tenancyId, propertyId, tenancyId },
    )
    return { ok: true as const }
  })
}

/**
 * Undoes a tenancy's latest occupants change (openspec: tenancies, "Changing
 * the occupants"). The first period stays: there is nothing to undo with
 * fewer than two.
 */
export async function undoTenancyOccupants(
  deps: TenancyDeps,
  propertyId: string,
  tenancyId: string,
): Promise<{ ok: true } | Failure> {
  return recordOnFlat(deps, propertyId, async () => {
    const tenancy = await deps.tenancies.get(tenancyId)
    if (tenancy?.propertyId !== propertyId) {
      return tenancyNotFound
    }
    const periods =
      (await deps.tenancies.occupantsFor([tenancyId]))[tenancyId] ?? []
    const latest = periods.at(-1)
    const previous = periods.at(-2)
    if (!latest || !previous) {
      return fail('occupants_nothing_to_undo')
    }
    const undone = await deps.tenancies.undoOccupants({
      actorId: deps.userId,
      propertyId,
      tenancyId,
      latestStart: latest.validFrom,
      previousStart: previous.validFrom,
    })
    if (!undone) {
      return missed(changedMeanwhile)
    }
    await recordChange(deps, 'tenancy.occupants_change_undone', {
      subjectId: tenancyId,
      propertyId,
      tenancyId,
    })
    return { ok: true as const }
  })
}

/** A tenant fee's kind, basis and description, as the form sends them. */
export interface FeeFields {
  kind: ChargeKind
  basis: ChargeBasis
  /** Set for the kind `other`. */
  description: string | null
}

/**
 * Adds a tenant fee to a tenancy with its first amount from a date (openspec:
 * tenancies, "Adding a tenant fee").
 */
export async function addTenantFee(
  deps: TenancyDeps,
  propertyId: string,
  tenancyId: string,
  fee: FeeFields & { amount: number; from: IsoDate },
): Promise<{ ok: true; feeId: string } | Failure<FieldReason | AlertReason>> {
  return recordOnFlat(deps, propertyId, async () => {
    const tenancy = await deps.tenancies.get(tenancyId)
    if (tenancy?.propertyId !== propertyId) {
      return tenancyNotFound
    }
    if (
      !Number.isInteger(fee.amount) ||
      fee.amount < 0 ||
      fee.amount > MAX_AMOUNT
    ) {
      return fail('amount_invalid')
    }
    const description =
      fee.kind === 'other' ? (fee.description?.trim() ?? '') : null
    if (
      fee.kind === 'other' &&
      (description === null ||
        description.length === 0 ||
        description.length > MAX_CHARGE_DESCRIPTION)
    ) {
      return fail('description_required')
    }
    const problem = validateTenancyPeriodDate(fee.from, {
      tenancy,
      latestStart: undefined,
    })
    if (problem) {
      return fail(problem)
    }
    const feeId = await deps.tenancies.addFee({
      actorId: deps.userId,
      propertyId,
      tenancyId,
      kind: fee.kind,
      basis: fee.basis,
      description,
      amount: fee.amount,
      from: fee.from,
    })
    if (feeId === null) {
      return missed(tenancyNotFound)
    }
    await recordChange(deps, 'tenancy.fee_added', {
      subjectId: tenancyId,
      propertyId,
      tenancyId,
      feeId,
    })
    return { ok: true as const, feeId }
  })
}

/**
 * The tenancy's fee, with the tenancy it must belong to, or a reason: a
 * tenancy that isn't the flat's is `tenant_fee_not_found` too.
 */
async function loadFee(
  deps: TenancyDeps,
  propertyId: string,
  tenancyId: string,
  feeId: string,
) {
  const tenancy = await deps.tenancies.get(tenancyId)
  if (tenancy?.propertyId !== propertyId) {
    return { ok: false, failure: fail('tenant_fee_not_found') } as const
  }
  const fees = (await deps.tenancies.feesFor([tenancyId]))[tenancyId] ?? []
  const fee = fees.find((f) => f.id === feeId)
  if (!fee) {
    return { ok: false, failure: fail('tenant_fee_not_found') } as const
  }
  return { ok: true, tenancy, fee } as const
}

/**
 * Gives a tenant fee a new amount from a date (openspec: tenancies, "Changing
 * a tenant fee"): a new period, or a correction on the latest period's start.
 * An amount of 0 ends the fee.
 */
export async function setTenantFee(
  deps: TenancyDeps,
  propertyId: string,
  tenancyId: string,
  feeId: string,
  change: { amount: number; from: IsoDate },
): Promise<{ ok: true } | Failure<FieldReason | AlertReason>> {
  return recordOnFlat(deps, propertyId, async () => {
    const loaded = await loadFee(deps, propertyId, tenancyId, feeId)
    if (!loaded.ok) {
      return loaded.failure
    }
    const { tenancy, fee } = loaded
    if (
      !Number.isInteger(change.amount) ||
      change.amount < 0 ||
      change.amount > MAX_AMOUNT
    ) {
      return fail('amount_invalid')
    }
    const latestStart = fee.amounts.at(-1)?.validFrom
    const problem = validateTenancyPeriodDate(change.from, {
      tenancy,
      latestStart,
    })
    if (problem) {
      return fail(problem)
    }
    if (latestStart === undefined) {
      return fail('tenant_fee_not_found')
    }
    const corrects = latestStart === change.from
    const set = await deps.tenancies.setFeeAmount({
      actorId: deps.userId,
      propertyId,
      tenancyId,
      feeId,
      amount: change.amount,
      from: change.from,
      latestStart,
      corrects,
    })
    if (!set) {
      return missed(changedMeanwhile)
    }
    await recordChange(
      deps,
      corrects ? 'tenancy.fee_amount_corrected' : 'tenancy.fee_amount_set',
      { subjectId: tenancyId, propertyId, tenancyId, feeId },
    )
    return { ok: true as const }
  })
}

/**
 * Undoes a tenant fee's latest change (openspec: tenancies, "Undoing a tenant
 * fee change"); the fee's only amount undone removes the fee.
 */
export async function undoTenantFee(
  deps: TenancyDeps,
  propertyId: string,
  tenancyId: string,
  feeId: string,
): Promise<{ ok: true } | Failure> {
  return recordOnFlat(deps, propertyId, async () => {
    const loaded = await loadFee(deps, propertyId, tenancyId, feeId)
    if (!loaded.ok) {
      return loaded.failure
    }
    const latest = loaded.fee.amounts.at(-1)
    if (!latest) {
      return fail('amount_nothing_to_undo')
    }
    const previous = loaded.fee.amounts.at(-2)
    const undone = await deps.tenancies.undoFeeChange({
      actorId: deps.userId,
      propertyId,
      tenancyId,
      feeId,
      latestStart: latest.validFrom,
      previousStart: previous?.validFrom ?? null,
    })
    if (!undone) {
      return missed(changedMeanwhile)
    }
    await recordChange(
      deps,
      previous ? 'tenancy.fee_change_undone' : 'tenancy.fee_removed',
      { subjectId: tenancyId, propertyId, tenancyId, feeId },
    )
    return { ok: true as const }
  })
}

/**
 * A flat's tenancy status for its card on the flats list. `contractPending`:
 * the contract of the tenancy the card is about, the running one or a vacant
 * flat's next one, isn't made.
 */
export type CardTenancyStatus = { contractPending: boolean } & (
  | { kind: 'let'; tenants: Tenant[] }
  | { kind: 'notice_given'; tenants: Tenant[]; on: IsoDate }
  | { kind: 'vacant'; nextStart: IsoDate | null }
)

/** The tenancy status of each of the user's flats, in one query. */
export async function listTenancyStatuses(
  deps: TenancyDeps,
): Promise<Record<string, CardTenancyStatus>> {
  const flats = await deps.properties.listForUser(deps.userId)
  const day = today(deps)
  const tenancies = await deps.tenancies.currentFor(
    flats.map((flat) => flat.id),
    day,
  )
  const statuses: Record<string, CardTenancyStatus> = {}
  for (const flat of flats) {
    const status = flatStatus(
      tenancies.filter((t) => t.propertyId === flat.id),
      day,
    )
    const shown = status.kind === 'vacant' ? status.next : status.tenancy
    const contractPending = shown?.contractMade === null
    statuses[flat.id] =
      status.kind === 'vacant'
        ? {
            kind: 'vacant',
            nextStart: status.next?.validFrom ?? null,
            contractPending,
          }
        : status.kind === 'let'
          ? {
              kind: 'let',
              tenants: status.tenancy.tenants,
              contractPending,
            }
          : {
              kind: 'notice_given',
              contractPending,
              tenants: status.tenancy.tenants,
              on: status.on,
            }
  }
  return statuses
}
