// A tenancy's month: its rent, occupants and tenant fees in one month, from
// the tenancy's own periods (openspec: tenancies, "The rent of a tenancy",
// "Occupants of a tenancy", "Tenant fees are recorded as periods"). The full
// monthly amounts; prorating by days is the rent payments' business
// (`rent-payments/status.ts`). Pure: no database access.
//
// The flat's usage charges count occupants by their own rule (the tenancy
// running on the month's first day, one while vacant) in
// `usage-charges/months.ts`; they are not part of a tenancy's month.
import {
  monthOf,
  periodOn,
  type Month,
  type Period,
} from '#/features/recurring-amounts/periods'
import type { IsoDate } from '#/lib/dates'
import type { ChargeBasis, ChargeKind } from '#/server/db/schema'
import type { FeeOfTenancy } from './fees'

/** A tenancy's periods, each oldest first. */
export interface TenancyPeriods {
  rent: readonly Period<number>[]
  occupants: readonly Period<number>[]
  fees: readonly FeeOfTenancy[]
}

/** A tenant fee in a month. */
export interface MonthFee {
  id: string
  kind: ChargeKind
  /** Set for the kind `other`. */
  description: string | null
  basis: ChargeBasis
  /** Cents: the period's amount, per month or per occupant per month. */
  perUnit: number
  /** Cents: the month's amount, `perUnit` times the occupants when per occupant. */
  amount: number
}

/** A tenancy's month. */
export interface TenancyMonth {
  /** Cents; undefined when no rent is in effect. */
  rent: number | undefined
  /** The persons living in the flat; one when no occupants are recorded. */
  persons: number
  /** The fees with an amount in effect this month, 0 € included, in order. */
  fees: MonthFee[]
  /** Cents: the rent and the fees; undefined without a rent. */
  total: number | undefined
}

/**
 * The tenancy's month. Each value is that of the period on the month's first
 * day, or on the tenancy's start day in the month it starts.
 */
export function tenancyMonth(
  tenancy: { validFrom: IsoDate },
  periods: TenancyPeriods,
  month: Month,
): TenancyMonth {
  const day =
    monthOf(tenancy.validFrom) === month ? tenancy.validFrom : `${month}-01`
  const valueOf = <T>(sequence: readonly Period<T>[]) =>
    periodOn(sequence, day)?.value
  const rent = valueOf(periods.rent)
  const persons = valueOf(periods.occupants) ?? 1
  const fees = periods.fees.flatMap((fee): MonthFee[] => {
    const perUnit = valueOf(fee.amounts)
    if (perUnit === undefined) {
      return []
    }
    return [
      {
        id: fee.id,
        kind: fee.kind,
        description: fee.description,
        basis: fee.basis,
        perUnit,
        amount: fee.basis === 'per_occupant' ? perUnit * persons : perUnit,
      },
    ]
  })
  return {
    rent,
    persons,
    fees,
    total:
      rent === undefined
        ? undefined
        : fees.reduce((sum, fee) => sum + fee.amount, rent),
  }
}
