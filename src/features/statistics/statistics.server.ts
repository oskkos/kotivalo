// The statistics page's data: the logic behind the server function in
// functions.ts, with its dependencies passed in so Workers tests can drive
// it (openspec: statistics). The user's flats, archived included, are the
// access check, and only the flats some Plus covers are read at all: every
// other flat leaves as an address and a reason. Every read is by the flats'
// ids, so the number of queries doesn't grow with the flats or the years.
// It only reads, so it logs nothing.
import type { DepositReturnRepository } from '#/features/deposits/deposit-return.repository.server'
import type { OwnershipRepository } from '#/features/ownership/ownership.repository.server'
import type { Period } from '#/features/ownership/periods'
import type { PlanRepository } from '#/features/plus/plan.repository.server'
import type { PropertyRepository } from '#/features/properties/property.repository.server'
import {
  loadPropertyData,
  type PropertyDataDeps,
} from '#/features/properties/property-data.server'
import type { TransactionRepository } from '#/features/transactions/transaction.repository.server'
import { holderOf, holderView } from '#/features/year-summary/holder'
import { holderShare, type Holder } from '#/features/year-summary/shares'
import { isoDateInFinland, type IsoDate } from '#/lib/dates'
import { flatStatistics, windowStart, type FlatStatisticsInput } from './months'
import { rentAndCharges } from './trend'
import type { StatisticsFlat, StatisticsView } from './view'

export interface StatisticsDeps extends PropertyDataDeps {
  /** The signed-in user. */
  userId: string
  properties: PropertyRepository
  ownership: OwnershipRepository
  depositReturns: DepositReturnRepository
  transactions: TransactionRepository
  plans: PlanRepository
  now: () => Date
}

/** Whether the period overlaps the statistics' window, up to today. */
const inWindow = (period: Period, from: IsoDate, day: IsoDate): boolean =>
  period.validFrom <= day && (period.validTo === null || period.validTo >= from)

const byAddress = (
  a: { streetAddress: string },
  b: { streetAddress: string },
) => a.streetAddress.localeCompare(b.streetAddress)

/**
 * The statistics for the user: the covered flats the holder has had a share
 * in, with their months, and the other flats named. The holder is the own
 * share, another owner of the covered flats (`person`: their id) or the whole
 * flats (`person`: `whole`); any other id gives the own share.
 */
export async function loadStatistics(
  deps: StatisticsDeps,
  person?: string,
): Promise<StatisticsView> {
  const day = isoDateInFinland(deps.now())
  const from = `${windowStart(day)}-01`
  const [active, archived, plan] = await Promise.all([
    deps.properties.listForUser(deps.userId),
    deps.properties.listArchivedForUser(deps.userId),
    deps.plans.summary(deps.userId),
  ])
  const accessible = [...active, ...archived]
  const coveredIds = new Set(plan.covered)
  const covered = accessible.filter((flat) => coveredIds.has(flat.id))
  const leftOut: StatisticsView['leftOut'] = accessible
    .filter((flat) => !coveredIds.has(flat.id))
    .map((flat) => ({
      propertyId: flat.id,
      streetAddress: flat.streetAddress,
      reason: 'no_plus',
    }))
  const base = {
    today: day,
    hasPlus: plan.hasPlus,
    accessible: accessible.length,
    covered: covered.length,
  }
  if (covered.length === 0) {
    return {
      ...base,
      holder: { kind: 'own' },
      people: [],
      counts: { own: 0, whole: 0 },
      flats: [],
      leftOut: leftOut.sort(byAddress),
    }
  }

  const ids = covered.map((flat) => flat.id)
  const [ownership, names, data, entries, returns] = await Promise.all([
    deps.ownership.rowsFor(ids),
    deps.ownership.namesFor(ids),
    loadPropertyData(deps, ids),
    deps.transactions.forStatistics(ids, from),
    deps.depositReturns.forProperties(ids),
  ])
  // Only periods inside the window count as having had a share.
  const windowed = (id: string): Period[] =>
    (ownership[id] ?? []).filter((period) => inWindow(period, from, day))
  const periods = covered.flatMap((flat) => windowed(flat.id))
  const holder: Holder = holderOf(deps.userId, periods, person)
  const hadShare = (id: string, of: Holder) =>
    windowed(id).some((period) => holderShare(period, of) > 0)

  const owners = new Map<string, number>()
  for (const flat of covered) {
    const here = new Set(
      windowed(flat.id).flatMap((period) =>
        period.shares.filter((s) => s.share > 0).map((s) => s.userId),
      ),
    )
    for (const userId of here) {
      owners.set(userId, (owners.get(userId) ?? 0) + 1)
    }
  }
  const people = [...owners]
    .filter(([userId]) => userId !== deps.userId)
    .map(([userId, flats]) => ({
      userId,
      name: names[userId] ?? null,
      flats,
    }))
    .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''))

  const flats: StatisticsFlat[] = []
  for (const flat of covered) {
    if (!hadShare(flat.id, holder)) {
      leftOut.push({
        propertyId: flat.id,
        streetAddress: flat.streetAddress,
        reason: 'no_share',
      })
      continue
    }
    const own = data[flat.id]
    const input: FlatStatisticsInput = {
      ownership: ownership[flat.id] ?? [],
      tenancies: own.tenancies,
      payments: own.payments,
      entries: entries.filter((entry) => entry.propertyId === flat.id),
      depositReturns: returns.filter((r) => r.propertyId === flat.id),
      charges: {
        maintenance: own.amounts.amounts.maintenance_charge,
        financing: own.amounts.financingCharges,
        exceptions: own.amounts.exceptions,
      },
      treatments: own.amounts.treatments,
      usageCharges: own.usageCharges,
    }
    const statistics = flatStatistics(input, holder, day)
    if (statistics.start === null) {
      leftOut.push({
        propertyId: flat.id,
        streetAddress: flat.streetAddress,
        reason: 'nothing_recorded',
      })
    }
    flats.push({
      propertyId: flat.id,
      streetAddress: flat.streetAddress,
      statistics,
      trend: rentAndCharges(
        { tenancies: own.tenancies, charges: input.charges },
        day,
      ),
    })
  }

  return {
    ...base,
    holder: holderView(deps.userId, holder, names),
    people,
    counts: {
      own: ids.filter((id) =>
        hadShare(id, { kind: 'owner', userId: deps.userId }),
      ).length,
      whole: ids.filter((id) => hadShare(id, { kind: 'whole' })).length,
    },
    flats: flats.sort(byAddress),
    leftOut: leftOut.sort(byAddress),
  }
}
