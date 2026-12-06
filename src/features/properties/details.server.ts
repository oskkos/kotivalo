// The flat details page's data in one read (openspec: properties, "The flat
// details page"): one access check, then the flat, its owners, tenancies,
// rent and charges, rent payments and latest entries. Statuses and amounts
// are computed from these by the page with the pure functions of each
// feature, as the other pages do.
import type {
  DocumentRepository,
  DocumentRow,
} from '#/features/documents/document.repository.server'
import type { OwnershipRepository } from '#/features/ownership/ownership.repository.server'
import type { RentPayment } from '#/features/rent-payments/rent-payment.repository.server'
import type { RentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import type {
  FeesByTenancy,
  OccupantsByTenancy,
  RentsByTenancy,
} from '#/features/rent-payments/status'
import {
  accumulatedCapitalised,
  type ExceptionsByTenancy,
} from '#/features/recurring-amounts/periods'
import type {
  RecurringAmountRepository,
  RecurringAmounts,
} from '#/features/recurring-amounts/recurring-amount.repository.server'
import type { PlanRepository } from '#/features/plus/plan.repository.server'
import {
  canRecordIn,
  choiceFlats,
  type ChoiceFlat,
  type FlatStanding,
} from '#/features/plus/standing'
import type { SharingRepository } from '#/features/sharing/sharing.repository.server'
import type {
  Tenancy,
  TenancyRepository,
} from '#/features/tenancies/tenancy.repository.server'
import type {
  TransactionRepository,
  TransactionRow,
} from '#/features/transactions/transaction.repository.server'
import type { UsageChargePeriods } from '#/features/usage-charges/months'
import type { UsageChargeRepository } from '#/features/usage-charges/usage-charge.repository.server'
import { isoDateInFinland, type IsoDate } from '#/lib/dates'
import type { PropertyRole } from '#/server/db/schema'
import type { CardOwner } from './ownership-line'
import type { Property } from './property'
import type { PropertyRepository } from './property.repository.server'

/** How many entries the page lists. */
export const LATEST_ENTRIES = 3

/** How many documents the page lists. */
export const LATEST_DOCUMENTS = 3

export interface FlatDetailsDeps {
  /** The signed-in user. */
  userId: string
  properties: PropertyRepository
  sharing: SharingRepository
  ownership: OwnershipRepository
  tenancies: TenancyRepository
  amounts: RecurringAmountRepository
  payments: RentPaymentRepository
  transactions: TransactionRepository
  documents: DocumentRepository
  usageCharges: UsageChargeRepository
  plans: PlanRepository
  now: () => Date
}

/** The user's plan on the flat (openspec: plus). */
export interface FlatPlan {
  standing: FlatStanding
  /** The user may record on the flat's tenancies and money. */
  canRecord: boolean
  /** The flats to choose the active one from, while the choice is open. */
  choices: ChoiceFlat[]
}

export interface FlatDetails extends RecurringAmounts {
  role: PropertyRole
  plan: FlatPlan
  property: Property
  /** The day in Finland the user archived the flat, or null. */
  archivedOn: IsoDate | null
  /** The current owners, the user as `isYou`. */
  owners: CardOwner[]
  /** Today in Finland. */
  today: IsoDate
  /** Newest first. */
  tenancies: Tenancy[]
  /** Each tenancy's rent periods, oldest first. */
  tenancyRents: RentsByTenancy
  /** Each tenancy's one-off rent months, oldest first. */
  tenancyRentExceptions: ExceptionsByTenancy
  /** Each tenancy's occupants periods, oldest first. */
  tenancyOccupants: OccupantsByTenancy
  /** The flat's usage charges with their periods. */
  usageCharges: UsageChargePeriods[]
  /** Each tenancy's tenant fees. */
  tenancyFees: FeesByTenancy
  /** Cents of financing charges added to the acquisition cost so far. */
  capitalised: number
  payments: RentPayment[]
  /** Newest first. */
  latestEntries: TransactionRow[]
  /** The latest documents by date, newest first, and how many there are. */
  documents: { latest: DocumentRow[]; count: number }
}

const notFound = { ok: false, reason: 'property_not_found' } as const

export async function getFlatDetails(
  deps: FlatDetailsDeps,
  propertyId: string,
): Promise<({ ok: true } & FlatDetails) | typeof notFound> {
  const [role, property, standing] = await Promise.all([
    deps.sharing.roleOf(deps.userId, propertyId),
    deps.properties.findForUser(deps.userId, propertyId),
    deps.plans.standing(deps.userId),
  ])
  if (!role || !property) {
    return notFound
  }
  const flatStanding = standing.flats.get(propertyId) ?? 'member'
  const choices = standing.mustChoose
    ? choiceFlats(standing, await deps.properties.listForUser(deps.userId))
    : []
  const [
    shares,
    tenancies,
    amounts,
    payments,
    latestEntries,
    usageCharges,
    latestDocuments,
    documentCount,
  ] = await Promise.all([
    deps.ownership.currentForUser(deps.userId),
    deps.tenancies.forProperty(propertyId),
    deps.amounts.forProperty(propertyId),
    deps.payments.forProperty(propertyId),
    deps.transactions.latest(propertyId, LATEST_ENTRIES),
    deps.usageCharges.forProperty(propertyId),
    deps.documents.latestForProperty(propertyId, LATEST_DOCUMENTS),
    deps.documents.countForProperty(propertyId),
  ])
  const today = isoDateInFinland(deps.now())
  const tenancyIds = tenancies.map((t) => t.id)
  const [tenancyRents, tenancyRentExceptions, tenancyOccupants, tenancyFees] =
    await Promise.all([
      deps.tenancies.rentsFor(tenancyIds),
      deps.tenancies.rentExceptionsFor(tenancyIds),
      deps.tenancies.occupantsFor(tenancyIds),
      deps.tenancies.feesFor(tenancyIds),
    ])
  return {
    ok: true,
    role,
    plan: {
      standing: flatStanding,
      canRecord: canRecordIn(flatStanding),
      choices,
    },
    property: {
      id: property.id,
      streetAddress: property.streetAddress,
      postcode: property.postcode,
      city: property.city,
      roomCount: property.roomCount,
      floorArea: property.floorArea,
      housingCompanyName: property.housingCompanyName,
      businessId: property.businessId,
      apartmentNumber: property.apartmentNumber,
    },
    archivedOn: property.archivedAt
      ? isoDateInFinland(property.archivedAt)
      : null,
    owners: shares
      .filter((share) => share.propertyId === propertyId)
      .map(({ name, share, userId }) => ({
        name,
        share,
        isYou: userId === deps.userId,
      })),
    today,
    tenancies,
    tenancyRents,
    tenancyRentExceptions,
    tenancyOccupants,
    tenancyFees,
    usageCharges,
    ...amounts,
    capitalised: accumulatedCapitalised(
      amounts.financingCharges,
      amounts.exceptions,
      amounts.treatments,
      today,
    ),
    payments,
    latestEntries,
    documents: { latest: latestDocuments, count: documentCount },
  }
}
