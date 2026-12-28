// Rent, charges and the financing charge treatment: the logic behind the
// server functions in functions.ts, with its dependencies passed in so
// Workers tests can drive it (openspec: recurring-amounts).
import type { ChangeRepository } from '#/features/change-history/change.repository.server'
import {
  recordChange,
  type ChangeNotifier,
} from '#/features/change-history/record.server'
import { missed, recordOnFlat } from '#/features/plus/recording.server'
import type { OwnershipRepository } from '#/features/ownership/ownership.repository.server'
import type { SharingRepository } from '#/features/sharing/sharing.repository.server'
import type { TenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import type { TenancyDates } from '#/features/tenancies/vacancy'
import { isoDateInFinland, type IsoDate } from '#/lib/dates'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import type {
  FinancingTreatment,
  PropertyRole,
  RecurringAmountKind,
} from '#/server/db/schema'
import type { Logger } from '#/server/log/log'
import { checkMonthException } from './exceptions'
import {
  accumulatedCapitalised,
  validateAmountDate,
  valueInMonth,
  type Period,
} from './periods'
import { MAINTENANCE_KEY } from './schemas'
import type {
  RecurringAmountRepository,
  RecurringAmounts,
} from './recurring-amount.repository.server'

export interface RecurringAmountDeps {
  /** The signed-in user. */
  userId: string
  amounts: RecurringAmountRepository
  ownership: OwnershipRepository
  sharing: SharingRepository
  log: Logger
  changes: ChangeRepository
  /** Tells the others of a recorded change (openspec: change-notifications). */
  notify: ChangeNotifier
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
const changedMeanwhile = {
  ok: false,
  reason: 'amount_changed',
} as const satisfies Failure

export interface RecurringAmountsView extends RecurringAmounts {
  role: PropertyRole
  /** A member with recording rights (openspec: sharing). */
  recording: boolean
  /**
   * The user may record on the flat: an owner within their plan, or a member
   * with recording rights within the owners' plan (plus).
   */
  canRecord: boolean
  /** Today in Finland, so the page and the server agree on "current". */
  today: IsoDate
  /** The start of the flat's first ownership period. */
  ownershipStart: IsoDate
  /** Financing charges capitalised so far, in cents. */
  capitalised: number
}

async function ownershipStart(
  deps: RecurringAmountDeps,
  propertyId: string,
): Promise<IsoDate | undefined> {
  const { periods } = await deps.ownership.history(propertyId)
  return periods.at(-1)?.validFrom
}

export async function getRecurringAmounts(
  deps: RecurringAmountDeps,
  propertyId: string,
): Promise<({ ok: true } & RecurringAmountsView) | typeof notFound> {
  const access = await deps.sharing.recordingAccess(deps.userId, propertyId)
  if (!access) {
    return notFound
  }
  const { role, recording, canRecord } = access
  const [data, start] = await Promise.all([
    deps.amounts.forProperty(propertyId),
    ownershipStart(deps, propertyId),
  ])
  const today = isoDateInFinland(deps.now())
  return {
    ok: true,
    ...data,
    role,
    recording,
    canRecord,
    today,
    ownershipStart: start ?? today,
    capitalised: accumulatedCapitalised(
      data.financingCharges,
      data.exceptions,
      data.treatments,
      today,
    ),
  }
}

export interface ChargesByMonthDeps extends RecurringAmountDeps {
  tenancies: Pick<TenancyRepository, 'forProperty'>
}

/**
 * What the charges page reads: the charge amounts and the dates of every
 * tenancy of the flat, ended ones too, for marking the vacant months
 * (openspec: recurring-amounts, "The charges page"). The other pages that
 * read the amounts don't need the tenancies.
 */
export async function getChargesByMonth(
  deps: ChargesByMonthDeps,
  propertyId: string,
): Promise<
  | ({ ok: true; tenancies: TenancyDates[] } & RecurringAmountsView)
  | typeof notFound
> {
  const view = await getRecurringAmounts(deps, propertyId)
  if (!view.ok) {
    return view
  }
  const tenancies = await deps.tenancies.forProperty(propertyId)
  return {
    ...view,
    tenancies: tenancies.map(({ validFrom, validTo }) => ({
      validFrom,
      validTo,
    })),
  }
}

/** Checks a start date against the flat's ownership and latest period. */
async function dateProblem(
  deps: RecurringAmountDeps,
  propertyId: string,
  from: IsoDate,
  latestStart: IsoDate | undefined,
): Promise<Failure<FieldReason> | typeof changedMeanwhile | undefined> {
  const start = await ownershipStart(deps, propertyId)
  if (!start) {
    return changedMeanwhile
  }
  const problem = validateAmountDate(from, {
    ownershipStart: start,
    latestStart,
  })
  return problem ? { ok: false, reason: problem } : undefined
}

const sameName = (a: string, b: string) =>
  a.toLocaleLowerCase('fi') === b.toLocaleLowerCase('fi')

const chargeNotFound = {
  ok: false,
  reason: 'financing_charge_not_found',
} as const satisfies Failure

/**
 * The periods a change applies to: the rent's, the maintenance charge's, or
 * the named financing charge's; undefined for a charge not of the flat.
 */
function sequenceOf(
  data: RecurringAmounts,
  kind: RecurringAmountKind,
  chargeId: string | undefined,
): readonly Period<number>[] | undefined {
  if (kind !== 'financing_charge') {
    return data.amounts[kind]
  }
  return data.financingCharges.find((charge) => charge.id === chargeId)?.periods
}

export async function setRecurringAmount(
  deps: RecurringAmountDeps,
  propertyId: string,
  change: {
    kind: RecurringAmountKind
    chargeId?: string
    amount: number
    from: IsoDate
  },
): Promise<{ ok: true } | Failure<FieldReason | AlertReason>> {
  return recordOnFlat(deps, propertyId, async () => {
    const data = await deps.amounts.forProperty(propertyId)
    const periods = sequenceOf(data, change.kind, change.chargeId)
    if (!periods) {
      return chargeNotFound
    }
    const latestStart = periods.at(-1)?.validFrom
    const problem = await dateProblem(
      deps,
      propertyId,
      change.from,
      latestStart,
    )
    if (problem) {
      return problem
    }
    const { chargeId } = change
    const applied = await deps.amounts.setAmount({
      propertyId,
      actorId: deps.userId,
      kind: change.kind,
      chargeId,
      amount: change.amount,
      from: change.from,
      latestStart: latestStart ?? null,
    })
    if (!applied) {
      return missed(changedMeanwhile)
    }
    await recordChange(deps, 'recurring_amount.set', {
      propertyId,
      kind: change.kind,
      ...(chargeId === undefined ? {} : { chargeId }),
      from: change.from,
      corrected: change.from === latestStart,
    })
    return { ok: true as const }
  })
}

export async function undoRecurringAmount(
  deps: RecurringAmountDeps,
  propertyId: string,
  kind: RecurringAmountKind,
  chargeId?: string,
): Promise<{ ok: true } | Failure> {
  return recordOnFlat(deps, propertyId, async () => {
    const data = await deps.amounts.forProperty(propertyId)
    const periods = sequenceOf(data, kind, chargeId)
    if (!periods) {
      return chargeNotFound
    }
    const latest = periods.at(-1)
    if (!latest) {
      return { ok: false, reason: 'amount_nothing_to_undo' }
    }
    const previousStart = periods.at(-2)?.validFrom ?? null
    const applied = await deps.amounts.undoLatestAmount({
      propertyId,
      actorId: deps.userId,
      kind,
      chargeId,
      latestStart: latest.validFrom,
      previousStart,
    })
    if (!applied) {
      return missed(changedMeanwhile)
    }
    await recordChange(deps, 'recurring_amount.undone', {
      propertyId,
      kind,
      ...(chargeId === undefined ? {} : { chargeId }),
      from: latest.validFrom,
    })
    if (chargeId !== undefined && previousStart === null) {
      await recordChange(deps, 'financing_charge.removed', {
        propertyId,
        chargeId,
      })
    }
    return { ok: true as const }
  })
}

/** Adds a financing charge with its first amount. */
export async function addFinancingCharge(
  deps: RecurringAmountDeps,
  propertyId: string,
  add: { name: string; amount: number; from: IsoDate },
): Promise<
  { ok: true; chargeId: string } | Failure<FieldReason | AlertReason>
> {
  return recordOnFlat(deps, propertyId, async () => {
    const { financingCharges } = await deps.amounts.forProperty(propertyId)
    if (
      financingCharges.some(
        (charge) => charge.name !== null && sameName(charge.name, add.name),
      )
    ) {
      return { ok: false, reason: 'financing_charge_name_taken' }
    }
    const problem = await dateProblem(deps, propertyId, add.from, undefined)
    if (problem) {
      return problem
    }
    const chargeId = crypto.randomUUID()
    const applied = await deps.amounts.addFinancingCharge({
      propertyId,
      actorId: deps.userId,
      chargeId,
      name: add.name,
      amount: add.amount,
      from: add.from,
    })
    if (!applied) {
      return missed(changedMeanwhile)
    }
    await recordChange(deps, 'financing_charge.added', {
      propertyId,
      chargeId,
      from: add.from,
    })
    return { ok: true as const, chargeId }
  })
}

/** Renames a financing charge; its own name doesn't count as taken. */
export async function renameFinancingCharge(
  deps: RecurringAmountDeps,
  propertyId: string,
  rename: { chargeId: string; name: string },
): Promise<{ ok: true } | Failure<FieldReason | AlertReason>> {
  return recordOnFlat(deps, propertyId, async () => {
    const { financingCharges } = await deps.amounts.forProperty(propertyId)
    if (!financingCharges.some((charge) => charge.id === rename.chargeId)) {
      return chargeNotFound
    }
    if (
      financingCharges.some(
        (charge) =>
          charge.id !== rename.chargeId &&
          charge.name !== null &&
          sameName(charge.name, rename.name),
      )
    ) {
      return { ok: false, reason: 'financing_charge_name_taken' }
    }
    const applied = await deps.amounts.renameFinancingCharge({
      propertyId,
      actorId: deps.userId,
      chargeId: rename.chargeId,
      name: rename.name,
    })
    if (!applied) {
      return missed(changedMeanwhile)
    }
    await recordChange(deps, 'financing_charge.renamed', {
      propertyId,
      chargeId: rename.chargeId,
    })
    return { ok: true as const }
  })
}

export async function setFinancingTreatment(
  deps: RecurringAmountDeps,
  propertyId: string,
  change: { treatment: FinancingTreatment; from: IsoDate },
): Promise<{ ok: true } | Failure<FieldReason | AlertReason>> {
  return recordOnFlat(deps, propertyId, async () => {
    const { treatments } = await deps.amounts.forProperty(propertyId)
    const first = treatments.at(0)
    const latestStart = treatments.at(-1)?.validFrom
    // A date before the first period fills the months before it: nothing
    // later changes, so the latest start is not a limit.
    const before = first !== undefined && change.from < first.validFrom
    const problem = await dateProblem(
      deps,
      propertyId,
      change.from,
      before ? undefined : latestStart,
    )
    if (problem) {
      // Earlier dates are accepted too, so the shared text would be wrong.
      return problem.reason === 'amount_date_too_early'
        ? { ok: false, reason: 'treatment_date_between_changes' }
        : problem
    }
    const applied = before
      ? await deps.amounts.setTreatmentBefore({
          propertyId,
          actorId: deps.userId,
          treatment: change.treatment,
          from: change.from,
          firstStart: first.validFrom,
          firstValue: first.value,
        })
      : await deps.amounts.setTreatment({
          propertyId,
          actorId: deps.userId,
          treatment: change.treatment,
          from: change.from,
          latestStart: latestStart ?? null,
        })
    if (!applied) {
      return missed(changedMeanwhile)
    }
    await recordChange(deps, 'financing_treatment.set', {
      propertyId,
      from: change.from,
      corrected: change.from === latestStart,
    })
    return { ok: true as const }
  })
}

export async function undoFinancingTreatment(
  deps: RecurringAmountDeps,
  propertyId: string,
): Promise<{ ok: true } | Failure> {
  return recordOnFlat(deps, propertyId, async () => {
    const { treatments } = await deps.amounts.forProperty(propertyId)
    const latest = treatments.at(-1)
    if (!latest) {
      return { ok: false, reason: 'treatment_nothing_to_undo' }
    }
    const applied = await deps.amounts.undoLatestTreatment({
      propertyId,
      actorId: deps.userId,
      latestStart: latest.validFrom,
      previousStart: treatments.at(-2)?.validFrom ?? null,
    })
    if (!applied) {
      return missed(changedMeanwhile)
    }
    await recordChange(deps, 'financing_treatment.undone', {
      propertyId,
      from: latest.validFrom,
    })
    return { ok: true as const }
  })
}

/** The kind and financing charge a charge key names. */
const sequenceKey = (
  charge: string,
): { kind: RecurringAmountKind; chargeId?: string } =>
  charge === MAINTENANCE_KEY
    ? { kind: 'maintenance_charge' }
    : { kind: 'financing_charge', chargeId: charge }

/**
 * Sets a one-off amount for a month of the maintenance charge or a financing
 * charge, replacing the one it has (openspec: recurring-amounts, "A one-off
 * charge for a month"). The periods stay as they are.
 */
export async function setChargeException(
  deps: RecurringAmountDeps,
  propertyId: string,
  set: {
    /** `maintenance` or a financing charge's id. */
    charge: string
    /** `YYYY-MM`. */
    month: string
    amount: number
    note: string | null
  },
): Promise<{ ok: true } | Failure<FieldReason | AlertReason>> {
  return recordOnFlat(deps, propertyId, async () => {
    const { kind, chargeId } = sequenceKey(set.charge)
    const data = await deps.amounts.forProperty(propertyId)
    const periods = sequenceOf(data, kind, chargeId)
    if (!periods) {
      return chargeNotFound
    }
    const problem = checkMonthException(
      valueInMonth(periods, set.month),
      set.amount,
    )
    if (problem) {
      return { ok: false, reason: problem }
    }
    const applied = await deps.amounts.setException({
      propertyId,
      actorId: deps.userId,
      kind,
      chargeId,
      month: set.month,
      amount: set.amount,
      note: set.note,
    })
    if (!applied) {
      return missed(changedMeanwhile)
    }
    await recordChange(deps, 'recurring_amount.exception_set', {
      propertyId,
      kind,
      ...(chargeId === undefined ? {} : { chargeId }),
      month: set.month,
    })
    return { ok: true as const }
  })
}

/** Removes a one-off charge: the periods' amount applies to its month again. */
export async function removeChargeException(
  deps: RecurringAmountDeps,
  propertyId: string,
  exceptionId: string,
): Promise<{ ok: true } | Failure> {
  return recordOnFlat(deps, propertyId, async () => {
    const { exceptions } = await deps.amounts.forProperty(propertyId)
    const found = Object.entries(exceptions)
      .flatMap(([key, list]) =>
        (list ?? [])
          .filter((e) => e.id === exceptionId)
          .map((e) => ({ key, e })),
      )
      .at(0)
    if (!found) {
      return { ok: false, reason: 'month_exception_not_found' }
    }
    const applied = await deps.amounts.removeException({
      propertyId,
      actorId: deps.userId,
      id: exceptionId,
    })
    if (!applied) {
      return missed({ ok: false, reason: 'month_exception_not_found' } as const)
    }
    const { kind, chargeId } = sequenceKey(found.key)
    await recordChange(deps, 'recurring_amount.exception_removed', {
      propertyId,
      kind,
      ...(chargeId === undefined ? {} : { chargeId }),
      month: found.e.month,
    })
    return { ok: true as const }
  })
}
