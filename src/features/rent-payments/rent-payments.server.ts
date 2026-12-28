// Rent payments: the logic behind the server functions in functions.ts,
// with its dependencies passed in so Workers tests can drive it (openspec:
// rent-payments). The rules are checked here first for the reason, and each
// write checks the owner role and the tenancy's months again in its
// statement. Amounts and names are never logged.
import type { ChangeRepository } from '#/features/change-history/change.repository.server'
import {
  recordChange,
  type ChangeNotifier,
} from '#/features/change-history/record.server'
import type { Property } from '#/features/properties/property'
import {
  withTenancyPeriods,
  type TenancyWithPeriods,
} from '#/features/properties/property-data.server'
import type { PropertyRepository } from '#/features/properties/property.repository.server'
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
import type {
  NewRentPayment,
  RentPayment,
  RentPaymentRepository,
} from './rent-payment.repository.server'
import type { PaidByMonth } from './reopened'
import { monthsToMark, tenancyMonths, type FlatRentData } from './status'

export interface RentPaymentDeps {
  /** The signed-in user. */
  userId: string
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
const outsideTenancy = fail('rent_payment_month_outside_tenancy')

const today = (deps: RentPaymentDeps) => isoDateInFinland(deps.now())

/** What the rent pages compute the months and statuses from. */
export interface RentPaymentsView {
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
  /** Every payment of the flat's tenancies, by month and payment date. */
  payments: RentPayment[]
}

/** The flat's tenancies, rent and payments, for everyone with access. */
export async function getRentPayments(
  deps: RentPaymentDeps,
  propertyId: string,
): Promise<({ ok: true } & RentPaymentsView) | typeof notFound> {
  const [access, property, tenancies, payments] = await Promise.all([
    deps.sharing.recordingAccess(deps.userId, propertyId),
    deps.properties.findForUser(deps.userId, propertyId),
    deps.tenancies.forProperty(propertyId),
    deps.payments.forProperty(propertyId),
  ])
  if (!access || !property) {
    return notFound
  }
  const { role, recording, canRecord } = access
  return {
    ok: true,
    role,
    recording,
    canRecord,
    property,
    today: today(deps),
    tenancies: await withTenancyPeriods(deps, tenancies),
    payments,
  }
}

/** This month's rent data of every flat the user has access to. */
export interface RentThisMonthView {
  today: IsoDate
  flats: FlatRentData<TenancyWithPeriods>[]
}

/**
 * For the flats list: the user's flats with the tenancies running this
 * month, their rent periods and this month's payments (openspec:
 * rent-payments, "The rent summary on the flats list"). Access is checked
 * once by listing the user's flats; every other read is by their ids.
 */
export async function listRentThisMonth(
  deps: RentPaymentDeps,
): Promise<RentThisMonthView> {
  const day = today(deps)
  const month = day.slice(0, 7)
  const ids = (await deps.properties.listForUser(deps.userId)).map(
    (flat) => flat.id,
  )
  const [tenancies, payments] = await Promise.all([
    deps.tenancies.currentFor(ids, `${month}-01`),
    deps.payments.forMonth(ids, month),
  ])
  const withPeriods = await withTenancyPeriods(deps, tenancies)
  return {
    today: day,
    flats: ids.map((propertyId) => ({
      propertyId,
      tenancies: withPeriods.filter((t) => t.propertyId === propertyId),
      payments: payments
        .filter((p) => p.propertyId === propertyId)
        .map(({ tenancyId, month, amount, paidOn }) => ({
          tenancyId,
          month,
          amount,
          paidOn,
        })),
    })),
  }
}

/** Whether the tenancy runs in `month`. */
const runsIn = (tenancy: Tenancy, month: string) =>
  tenancyMonths(tenancy, month, month).length > 0

/**
 * One month of a tenancy: the view narrowed to it, and every payment of the
 * flat for the year's table beside the month.
 */
export async function getRentMonth(
  deps: RentPaymentDeps,
  propertyId: string,
  tenancyId: string,
  month: string,
): Promise<
  | ({
      ok: true
      tenancy: TenancyWithPeriods
      month: string
      allPayments: RentPayment[]
    } & RentPaymentsView)
  | typeof notFound
  | typeof tenancyNotFound
  | typeof outsideTenancy
> {
  const view = await getRentPayments(deps, propertyId)
  if (!view.ok) {
    return view
  }
  const tenancy = view.tenancies.find((t) => t.id === tenancyId)
  if (!tenancy) {
    return tenancyNotFound
  }
  if (!runsIn(tenancy, month)) {
    return outsideTenancy
  }
  return {
    ...view,
    tenancy,
    month,
    allPayments: view.payments,
    payments: view.payments.filter(
      (p) => p.tenancyId === tenancyId && p.month === month,
    ),
  }
}

/**
 * Cents paid for each month of a tenancy, for everyone with access: what a
 * fee form counts the paid months it reopens from (openspec: tenancies,
 * "Adding a tenant fee", "Changing a tenant fee").
 */
export async function getPaidMonths(
  deps: RentPaymentDeps,
  propertyId: string,
  tenancyId: string,
): Promise<{ ok: true; paid: PaidByMonth } | typeof notFound> {
  const [role, rows] = await Promise.all([
    deps.sharing.roleOf(deps.userId, propertyId),
    deps.payments.paidByMonth(propertyId, tenancyId),
  ])
  if (role === undefined) {
    return notFound
  }
  const paid: PaidByMonth = {}
  for (const row of rows) {
    paid[row.month] = row.paid
  }
  return { ok: true, paid }
}

/** Records a payment for a month of a tenancy. Owners only. */
export async function recordRentPayment(
  deps: RentPaymentDeps,
  propertyId: string,
  payment: NewRentPayment,
): Promise<
  { ok: true; paymentId: string } | Failure<FieldReason | AlertReason>
> {
  return recordOnFlat(deps, propertyId, async () => {
    const tenancy = await deps.tenancies.get(payment.tenancyId)
    if (tenancy?.propertyId !== propertyId) {
      return tenancyNotFound
    }
    if (payment.paidOn > today(deps)) {
      return fail('rent_payment_date_in_future')
    }
    if (!runsIn(tenancy, payment.month)) {
      return outsideTenancy
    }
    const paymentId = await deps.payments.record(
      deps.userId,
      propertyId,
      payment,
      deps.now(),
    )
    if (paymentId === null) {
      // The role or the tenancy changed between the checks and the write.
      return missed(outsideTenancy)
    }
    await recordChange(deps, 'rent_payment.recorded', {
      subjectId: paymentId,
      propertyId,
      tenancyId: payment.tenancyId,
      paymentId,
    })
    return { ok: true as const, paymentId }
  })
}

/** Deletes a payment of one of the flat's tenancies. Owners only. */
export async function deleteRentPayment(
  deps: RentPaymentDeps,
  propertyId: string,
  paymentId: string,
): Promise<{ ok: true } | Failure> {
  return recordOnFlat(deps, propertyId, async () => {
    const removed = await deps.payments.remove(
      deps.userId,
      propertyId,
      paymentId,
    )
    if (!removed) {
      return missed(async () =>
        (await deps.payments.isFromDeposit(propertyId, paymentId))
          ? fail('rent_payment_from_deposit')
          : fail('rent_payment_not_found'),
      )
    }
    await recordChange(deps, 'rent_payment.deleted', {
      subjectId: paymentId,
      propertyId,
      paymentId,
    })
    return { ok: true as const }
  })
}

/** A non-empty list, so the first element needs no check. */
function nonEmpty<T>(list: T[]): list is [T, ...T[]] {
  return list.length > 0
}

/**
 * Marks the missing rent of a year's months as paid, all or none (openspec:
 * rent-payments, "Marking a year's rent as paid"). The server works out the
 * months to mark itself and takes what the browser sent only as what the user
 * confirmed: any month or amount that isn't among its own, a repeated month
 * and another flat's tenancy are refused with `rent_payments_changed`. Each
 * payment is dated on its month's due date, from the server's own row.
 */
export async function markYearPaid(
  deps: RentPaymentDeps,
  propertyId: string,
  input: {
    year: number
    months: { tenancyId: string; month: string; amount: number }[]
  },
): Promise<{ ok: true; count: number } | Failure> {
  const changed = fail('rent_payments_changed')
  return recordOnFlat(deps, propertyId, async () => {
    const [tenancies, payments] = await Promise.all([
      deps.tenancies.forProperty(propertyId),
      deps.payments.forProperty(propertyId),
    ])
    const toMark = monthsToMark({
      tenancies: await withTenancyPeriods(deps, tenancies),
      payments,
      today: today(deps),
      year: input.year,
    })
    const key = (tenancyId: string, month: string) => `${tenancyId}|${month}`
    const confirmed = new Map(
      input.months.map((sent) => [key(sent.tenancyId, sent.month), sent]),
    )
    if (confirmed.size !== input.months.length) {
      return changed
    }
    const marked = toMark.filter((row) =>
      confirmed.has(key(row.tenancy.id, row.month)),
    )
    // Every sent month is one of the flat's, with the amount the server has.
    if (
      marked.length !== confirmed.size ||
      marked.some(
        (row) =>
          confirmed.get(key(row.tenancy.id, row.month))?.amount !== row.missing,
      )
    ) {
      return changed
    }
    const writes: NewRentPayment[] = marked.map((row) => ({
      tenancyId: row.tenancy.id,
      month: row.month,
      amount: row.missing ?? 0,
      paidOn: row.dueDate,
    }))
    if (!nonEmpty(writes)) {
      return changed
    }
    const year = String(input.year).padStart(4, '0')
    const ofYear = payments.filter((p) => p.month.startsWith(`${year}-`))
    const concerned = new Set(writes.map((write) => write.tenancyId))
    const firstId = await deps.payments.recordMonths(
      deps.userId,
      propertyId,
      {
        year: input.year,
        payments: {
          count: ofYear.length,
          sum: ofYear.reduce((sum, p) => sum + p.amount, 0),
        },
        tenancies: tenancies
          .filter((t) => concerned.has(t.id))
          .map((t) => ({
            id: t.id,
            validFrom: t.validFrom,
            validTo: t.validTo,
          })),
      },
      writes,
      deps.now(),
    )
    if (firstId === null) {
      // The role or the flat's payments changed between the read and the write.
      return missed(changed)
    }
    await recordChange(deps, 'rent_payment.year_recorded', {
      subjectId: firstId,
      propertyId,
      payments: writes.length,
    })
    return { ok: true as const, count: writes.length }
  })
}
