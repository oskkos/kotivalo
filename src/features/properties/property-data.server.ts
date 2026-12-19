// What a list of flats holds over time, read with a fixed number of queries
// per 90 flats (`MAX_IDS_PER_QUERY`: each read by ids runs in chunks, D1
// binding at most 100 parameters): each flat's tenancies with their periods
// (rent, one-off rent months, occupants, tenant fees), its rent payments,
// charges and usage charges. The year summary, the data export and the
// pages of a flat read them here. A tenancy's periods are read together by
// `tenancyRepository.periodsFor`, so a new table of a tenancy's periods is
// added there, and a new table of a flat's periods here.
//
// Which flats a user's reports read is decided here too (`userFlats`): the
// flats with access, archived included, and the formerly owned ones. The
// readers given ids have checked access: the ids are flats the user may see.
// What differs by caller (entries by year or all of them, documents, deposit
// returns) the caller reads itself.
import type { Property } from '#/features/properties/property'
import type { PropertyRepository } from '#/features/properties/property.repository.server'
import type { ChargePeriods } from '#/features/recurring-amounts/charges'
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

/** One flat's tenancies and payments: what rent is due and paid. */
export interface TenancyData {
  /** Newest first, each with its periods. */
  tenancies: TenancyWithPeriods[]
  /** Every month's payments of the flat's tenancies. */
  payments: PropertyRentPayment[]
}

/** One flat's data. */
export interface PropertyData extends TenancyData {
  /** The maintenance and financing charges, their one-off months and treatment. */
  amounts: RecurringAmounts
  /** The same charges as the year's calculations read them. */
  charges: ChargePeriods
  usageCharges: UsageChargePeriods[]
}

export interface TenancyPeriodDeps {
  tenancies: TenancyRepository
}

export interface TenancyDataDeps extends TenancyPeriodDeps {
  payments: RentPaymentRepository
}

export interface PropertyDataDeps extends TenancyDataDeps {
  amounts: RecurringAmountRepository
  usageCharges: UsageChargeRepository
}

/** The flats a user's reports and export read. */
export interface UserFlats {
  /** The flats with access, archived included. */
  accessible: Property[]
  /** The ids of the archived ones among them. */
  archivedIds: ReadonlySet<string>
  /**
   * The flats the user formerly owned (openspec: year-summary, "A former
   * owner's year summary"), read for the own periods only; empty unless
   * asked for.
   */
  former: Property[]
}

/**
 * The user's flats, archived included, and with `former` the flats they
 * formerly owned: the access check of every reader of all the user's flats.
 */
export async function userFlats(
  deps: { userId: string; properties: PropertyRepository },
  options: { former: boolean },
): Promise<UserFlats> {
  const [active, archived, former] = await Promise.all([
    deps.properties.listForUser(deps.userId),
    deps.properties.listArchivedForUser(deps.userId),
    options.former
      ? deps.properties.listFormerlyOwnedForUser(deps.userId)
      : Promise.resolve([]),
  ])
  return {
    accessible: [...active, ...archived],
    archivedIds: new Set(archived.map((flat) => flat.id)),
    former,
  }
}

/**
 * The tenancies with their periods (`tenancyRepository.periodsFor`), in the
 * order given, with a fixed number of queries per 90 tenancies.
 */
export async function withTenancyPeriods<T extends { id: string }>(
  deps: TenancyPeriodDeps,
  tenancies: readonly T[],
): Promise<TenancyWithPeriods<T>[]> {
  const periods = await deps.tenancies.periodsFor(tenancies.map((t) => t.id))
  return tenancies.map((tenancy) => ({ ...tenancy, ...periods[tenancy.id] }))
}

/**
 * Each flat's tenancies and payments by its id, with a fixed number of
 * queries per 90 flats: for a reader that needs no charges.
 */
export async function loadTenancyData(
  deps: TenancyDataDeps,
  propertyIds: readonly string[],
): Promise<Record<string, TenancyData>> {
  const ids = [...propertyIds]
  const [tenancies, payments] = await Promise.all([
    deps.tenancies
      .forProperties(ids)
      .then((list) => withTenancyPeriods(deps, list)),
    deps.payments.forProperties(ids),
  ])
  return Object.fromEntries(
    ids.map((id) => [
      id,
      {
        tenancies: tenancies.filter((t) => t.propertyId === id),
        payments: payments.filter((p) => p.propertyId === id),
      },
    ]),
  )
}

/** Each flat's data by its id, with a fixed number of queries per 90 flats. */
export async function loadPropertyData(
  deps: PropertyDataDeps,
  propertyIds: readonly string[],
): Promise<Record<string, PropertyData>> {
  const ids = [...propertyIds]
  const [tenancyData, amounts, usageCharges] = await Promise.all([
    loadTenancyData(deps, ids),
    deps.amounts.forProperties(ids),
    deps.usageCharges.forProperties(ids),
  ])
  return Object.fromEntries(
    ids.map((id) => [
      id,
      {
        ...tenancyData[id],
        amounts: amounts[id],
        charges: {
          maintenance: amounts[id].amounts.maintenance_charge,
          financing: amounts[id].financingCharges,
          exceptions: amounts[id].exceptions,
        },
        usageCharges: usageCharges[id],
      },
    ]),
  )
}
