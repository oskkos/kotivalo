// Deposit returns: the logic behind the server functions in functions.ts,
// with its dependencies passed in so Workers tests can drive it (openspec:
// deposits). The rules are checked here first for the reason, and each write
// checks the owner role and the tenancy again in its statements. Amounts,
// notes and names are never logged.
import type { ChangeRepository } from '#/features/change-history/change.repository.server'
import {
  recordChange,
  type ChangeNotifier,
} from '#/features/change-history/record.server'
import type { Property } from '#/features/properties/property'
import type { PropertyRepository } from '#/features/properties/property.repository.server'
import type { RentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import type { SharingRepository } from '#/features/sharing/sharing.repository.server'
import type {
  Tenancy,
  TenancyRepository,
} from '#/features/tenancies/tenancy.repository.server'
import { isoDateInFinland, type IsoDate } from '#/lib/dates'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import type { PropertyRole } from '#/server/db/schema'
import { missed, recordOnFlat } from '#/features/plus/recording.server'
import type { Logger } from '#/server/log/log'
import {
  allocateRentKept,
  checkReturn,
  checkReturnFields,
  missingRent,
  type MissingMonth,
} from './deposit'
import type {
  DepositReturn,
  DepositReturnFields,
  DepositReturnRepository,
} from './deposit-return.repository.server'

export interface DepositDeps {
  /** The signed-in user. */
  userId: string
  deposits: DepositReturnRepository
  payments: RentPaymentRepository
  tenancies: TenancyRepository
  properties: PropertyRepository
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

const fail = <R extends FieldReason | AlertReason>(reason: R): Failure<R> => ({
  ok: false,
  reason,
})

const notFound = fail('property_not_found')
const tenancyNotFound = fail('tenancy_not_found')

const today = (deps: DepositDeps) => isoDateInFinland(deps.now())

/** What the return page shows. */
export interface DepositReturnView {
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
  tenancy: Tenancy
  /** The flat's other tenancies, for the page the form returns to. */
  others: Tenancy[]
  /** The recorded return, if any. */
  depositReturn: DepositReturn | undefined
  /**
   * The rent missing from the tenancy's months, oldest first, without the
   * return's own payments. Empty while the tenancy has no last rent day.
   */
  missing: MissingMonth[]
}

/** The months with rent missing, leaving out the return's own payments. */
async function missingFor(
  deps: DepositDeps,
  propertyId: string,
  tenancy: Tenancy,
  returnId: string | undefined,
): Promise<MissingMonth[]> {
  if (tenancy.validTo === null) {
    return []
  }
  const [periods, payments] = await Promise.all([
    deps.tenancies.periodsOf(tenancy.id),
    deps.payments.forProperty(propertyId),
  ])
  return missingRent(
    { ...tenancy, ...periods, validTo: tenancy.validTo },
    {
      payments: payments.filter(
        (p) =>
          p.tenancyId === tenancy.id &&
          (returnId === undefined || p.depositReturnId !== returnId),
      ),
    },
  )
}

/** A tenancy of the flat with its return and the rent missing. */
export async function getDepositReturn(
  deps: DepositDeps,
  propertyId: string,
  tenancyId: string,
): Promise<
  ({ ok: true } & DepositReturnView) | typeof notFound | typeof tenancyNotFound
> {
  const [access, property, tenancy] = await Promise.all([
    deps.sharing.recordingAccess(deps.userId, propertyId),
    deps.properties.findForUser(deps.userId, propertyId),
    deps.tenancies.get(tenancyId),
  ])
  if (!access || !property) {
    return notFound
  }
  const { role, recording, canRecord } = access
  if (tenancy?.propertyId !== propertyId) {
    return tenancyNotFound
  }
  const [depositReturn, all] = await Promise.all([
    deps.deposits.forTenancy(tenancyId),
    deps.tenancies.forProperty(propertyId),
  ])
  return {
    ok: true,
    role,
    recording,
    canRecord,
    property,
    today: today(deps),
    tenancy,
    others: all.filter((t) => t.id !== tenancyId),
    depositReturn,
    missing: await missingFor(deps, propertyId, tenancy, depositReturn?.id),
  }
}

export interface ReturnInputFields extends DepositReturnFields {
  deductions: boolean
}

/** The stored fields of an input. */
const fieldsOf = (input: ReturnInputFields): DepositReturnFields => ({
  returnedOn: input.returnedOn,
  rentKept: input.rentKept,
  damageKept: input.damageKept,
  note: input.note,
})

/** Records the return of a tenancy's deposit. Owners only. */
export async function recordDepositReturn(
  deps: DepositDeps,
  propertyId: string,
  tenancyId: string,
  input: ReturnInputFields,
): Promise<
  { ok: true; returnId: string } | Failure<FieldReason | AlertReason>
> {
  return recordOnFlat(deps, propertyId, async () => {
    const tenancy = await deps.tenancies.get(tenancyId)
    if (tenancy?.propertyId !== propertyId) {
      return tenancyNotFound
    }
    const existing = await deps.deposits.forTenancy(tenancyId)
    const problem = checkReturn({
      ...input,
      deposit: tenancy.deposit ?? null,
      lastRentDay: tenancy.validTo,
      hasReturn: existing !== undefined,
      today: today(deps),
    })
    if (problem) {
      return fail(problem)
    }
    const allocation = allocateRentKept(
      await missingFor(deps, propertyId, tenancy, undefined),
      input.rentKept,
    )
    if (!allocation.ok) {
      return fail(allocation.reason)
    }
    const fields = fieldsOf(input)
    const returnId = await deps.deposits.record(
      deps.userId,
      propertyId,
      tenancyId,
      fields,
      allocation.payments,
      deps.now(),
    )
    if (returnId === null) {
      // The role, the tenancy or a return recorded meanwhile.
      return missed(fail('deposit_return_exists'))
    }
    await recordChange(deps, 'deposit.return_recorded', {
      subjectId: tenancyId,
      propertyId,
      tenancyId,
      returnId,
    })
    return { ok: true as const, returnId }
  })
}

/** Corrects the recorded return of a tenancy. Owners only. */
export async function updateDepositReturn(
  deps: DepositDeps,
  propertyId: string,
  tenancyId: string,
  input: ReturnInputFields,
): Promise<{ ok: true } | Failure<FieldReason | AlertReason>> {
  return recordOnFlat(deps, propertyId, async () => {
    const tenancy = await deps.tenancies.get(tenancyId)
    if (tenancy?.propertyId !== propertyId) {
      return tenancyNotFound
    }
    const existing = await deps.deposits.forTenancy(tenancyId)
    if (existing === undefined) {
      return tenancyNotFound
    }
    if (tenancy.deposit == null || tenancy.validTo === null) {
      return fail('deposit_not_set')
    }
    const problem = checkReturnFields({
      ...input,
      deposit: tenancy.deposit,
      lastRentDay: tenancy.validTo,
      today: today(deps),
    })
    if (problem) {
      return fail(problem)
    }
    const allocation = allocateRentKept(
      await missingFor(deps, propertyId, tenancy, existing.id),
      input.rentKept,
    )
    if (!allocation.ok) {
      return fail(allocation.reason)
    }
    const fields = fieldsOf(input)
    const updated = await deps.deposits.update(
      deps.userId,
      propertyId,
      existing.id,
      fields,
      allocation.payments,
      deps.now(),
    )
    if (!updated) {
      return missed(tenancyNotFound)
    }
    await recordChange(deps, 'deposit.return_updated', {
      subjectId: tenancyId,
      propertyId,
      tenancyId,
      returnId: existing.id,
    })
    return { ok: true as const }
  })
}

/** Deletes the recorded return of a tenancy, and its payments. Owners only. */
export async function deleteDepositReturn(
  deps: DepositDeps,
  propertyId: string,
  tenancyId: string,
): Promise<{ ok: true } | Failure> {
  return recordOnFlat(deps, propertyId, async () => {
    const tenancy = await deps.tenancies.get(tenancyId)
    if (tenancy?.propertyId !== propertyId) {
      return tenancyNotFound
    }
    const existing = await deps.deposits.forTenancy(tenancyId)
    if (existing === undefined) {
      return tenancyNotFound
    }
    const removed = await deps.deposits.remove(
      deps.userId,
      propertyId,
      existing.id,
    )
    if (!removed) {
      return missed(tenancyNotFound)
    }
    await recordChange(deps, 'deposit.return_deleted', {
      subjectId: tenancyId,
      propertyId,
      tenancyId,
      returnId: existing.id,
    })
    return { ok: true as const }
  })
}
