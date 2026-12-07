// What a list of flats holds over time, read with a fixed number of queries
// whatever the number of flats: each flat's tenancies with their periods
// (rent, one-off rent months, occupants, tenant fees), its rent payments,
// charges and usage charges. The year summary, the data export and the
// pages of a flat read them here, so a new table of a tenancy's or a flat's
// periods is added in one place.
//
// The caller has checked access: the ids are flats the user may see. What
// differs by caller (entries by year or all of them, documents, deposit
// returns) the caller reads itself.
import type {
  RecurringAmountRepository,
  RecurringAmounts,
} from '#/features/recurring-amounts/recurring-amount.repository.server'
import type { RentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import type { TenancyPeriods } from '#/features/tenancies/month'
import type {
  Tenancy,
  TenancyRepository,
} from '#/features/tenancies/tenancy.repository.server'
import type { UsageChargePeriods } from '#/features/usage-charges/months'
import type { UsageChargeRepository } from '#/features/usage-charges/usage-charge.repository.server'

/** A tenancy with its periods, each oldest first. */
export type TenancyWithPeriods<T extends { id: string } = Tenancy> = T &
  TenancyPeriods

/** A flat's rent payment, as the repository reads it. */
export type PropertyRentPayment = Awaited<
  ReturnType<RentPaymentRepository['forProperties']>
>[number]

/** One flat's data. */
export interface PropertyData {
  /** Newest first, each with its periods. */
  tenancies: TenancyWithPeriods[]
  /** Every month's payments of the flat's tenancies. */
  payments: PropertyRentPayment[]
  /** The maintenance and financing charges, their one-off months and treatment. */
  amounts: RecurringAmounts
  usageCharges: UsageChargePeriods[]
}

export interface TenancyPeriodDeps {
  tenancies: TenancyRepository
}

export interface PropertyDataDeps extends TenancyPeriodDeps {
  payments: RentPaymentRepository
  amounts: RecurringAmountRepository
  usageCharges: UsageChargeRepository
}

/**
 * The tenancies with their periods, in the order given, with the same
 * queries whatever their number.
 */
export async function withTenancyPeriods<T extends { id: string }>(
  deps: TenancyPeriodDeps,
  tenancies: readonly T[],
): Promise<TenancyWithPeriods<T>[]> {
  const ids = tenancies.map((t) => t.id)
  const [rents, rentExceptions, occupants, fees] = await Promise.all([
    deps.tenancies.rentsFor(ids),
    deps.tenancies.rentExceptionsFor(ids),
    deps.tenancies.occupantsFor(ids),
    deps.tenancies.feesFor(ids),
  ])
  return tenancies.map((tenancy) => ({
    ...tenancy,
    rent: rents[tenancy.id] ?? [],
    rentExceptions: rentExceptions[tenancy.id] ?? [],
    occupants: occupants[tenancy.id] ?? [],
    fees: fees[tenancy.id] ?? [],
  }))
}

/** Each flat's data by its id, with the same queries whatever the number of flats. */
export async function loadPropertyData(
  deps: PropertyDataDeps,
  propertyIds: readonly string[],
): Promise<Record<string, PropertyData>> {
  const ids = [...propertyIds]
  const [tenancies, payments, amounts, usageCharges] = await Promise.all([
    deps.tenancies
      .forProperties(ids)
      .then((list) => withTenancyPeriods(deps, list)),
    deps.payments.forProperties(ids),
    deps.amounts.forProperties(ids),
    deps.usageCharges.forProperties(ids),
  ])
  return Object.fromEntries(
    ids.map((id) => [
      id,
      {
        tenancies: tenancies.filter((t) => t.propertyId === id),
        payments: payments.filter((p) => p.propertyId === id),
        amounts: amounts[id],
        usageCharges: usageCharges[id],
      },
    ]),
  )
}
