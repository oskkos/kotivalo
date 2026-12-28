// What needs the user's attention, loaded for the flats list (openspec:
// attention). The rules are in items.ts; this reads the data with a fixed
// number of queries, whatever the number of flats (design.md, decision 7),
// and nothing is stored or logged: it is a read.
import type { DepositReturnRepository } from '#/features/deposits/deposit-return.repository.server'
import type { OwnershipRepository } from '#/features/ownership/ownership.repository.server'
import type { PlanRepository } from '#/features/plus/plan.repository.server'
import { canRecordIn } from '#/features/plus/standing'
import {
  loadTenancyData,
  type TenancyDataDeps,
} from '#/features/properties/property-data.server'
import type { PropertyRepository } from '#/features/properties/property.repository.server'
import type { RecurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import { isoDateInFinland, type IsoDate } from '#/lib/dates'
import { attentionItems, type AttentionFlat, type AttentionItem } from './items'

export interface AttentionDeps extends TenancyDataDeps {
  /** The signed-in user. */
  userId: string
  properties: PropertyRepository
  plan: PlanRepository
  amounts: RecurringAmountRepository
  depositReturns: DepositReturnRepository
  ownership: OwnershipRepository
  /** The language the street addresses are put in order by. */
  locale: string
  now: () => Date
}

export interface AttentionView {
  /** Today in Finland. */
  today: IsoDate
  items: AttentionItem[]
}

/**
 * What needs attention across the user's flats that they haven't archived and
 * can record on. Access is checked once by listing the user's flats; every
 * other read is by their ids.
 */
export async function getAttention(
  deps: AttentionDeps,
): Promise<AttentionView> {
  const today = isoDateInFinland(deps.now())
  const [listed, plan] = await Promise.all([
    deps.properties.listForUser(deps.userId),
    deps.plan.summary(deps.userId),
  ])
  const flats = listed.filter((flat) => {
    const standing = plan.flats[flat.id] as
      (typeof plan.flats)[string] | undefined
    return standing !== undefined && canRecordIn(standing)
  })
  if (flats.length === 0) {
    return { today, items: [] }
  }
  const ids = flats.map((flat) => flat.id)
  const [data, amounts, returns, owned] = await Promise.all([
    loadTenancyData(deps, ids),
    deps.amounts.forProperties(ids),
    deps.depositReturns.forProperties(ids),
    deps.ownership.rowsFor(ids),
  ])
  const input: AttentionFlat[] = flats.map((flat) => {
    const own = amounts[flat.id]
    return {
      id: flat.id,
      streetAddress: flat.streetAddress,
      archived: false,
      standing: plan.flats[flat.id],
      housingCompany: {
        name: flat.housingCompanyName ?? null,
        businessId: flat.businessId ?? null,
        apartmentNumber: flat.apartmentNumber ?? null,
      },
      tenancies: data[flat.id].tenancies,
      payments: data[flat.id].payments,
      charges: {
        maintenance: own.amounts.maintenance_charge,
        financing: own.financingCharges,
        exceptions: own.exceptions,
      },
      treatments: own.treatments,
      ownedFrom: owned[flat.id]?.at(-1)?.validFrom ?? null,
      returned: new Set(
        returns
          .filter((depositReturn) => depositReturn.propertyId === flat.id)
          .map((depositReturn) => depositReturn.tenancyId),
      ),
    }
  })
  return {
    today,
    items: attentionItems({ today, locale: deps.locale, flats: input }),
  }
}
