// The flat details page's data in one read (openspec: properties, "The flat
// details page"): one access check, then the flat, its owners, tenancies,
// rent and charges, rent payments and latest entries. Statuses and amounts
// are computed from these by the page with the pure functions of each
// feature, as the other pages do.
import type {
  BuildingContact,
  BuildingInfoRepository,
  BuildingNotes,
} from '#/features/building-info/building-info.repository.server'
import { sortContacts } from '#/features/building-info/order'
import type { ChangeRepository } from '#/features/change-history/change.repository.server'
import { changeView, type ChangeView } from '#/features/change-history/view'
import type {
  DocumentRepository,
  DocumentRow,
} from '#/features/documents/document.repository.server'
import type { OwnershipRepository } from '#/features/ownership/ownership.repository.server'
import type { RentPayment } from '#/features/rent-payments/rent-payment.repository.server'
import type { RentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import { accumulatedCapitalised } from '#/features/recurring-amounts/periods'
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
import type { TenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import {
  withTenancyPeriods,
  type TenancyWithPeriods,
} from './property-data.server'
import type {
  TransactionRepository,
  TransactionRow,
} from '#/features/transactions/transaction.repository.server'
import type { UsageChargePeriods } from '#/features/usage-charges/months'
import type { UsageChargeRepository } from '#/features/usage-charges/usage-charge.repository.server'
import { historySince } from '#/lib/change-history'
import { isoDateInFinland, type IsoDate } from '#/lib/dates'
import type { PropertyRole } from '#/server/db/schema'
import type { CardOwner } from './ownership-line'
import type { Property } from './property'
import type { PropertyRepository } from './property.repository.server'

/** How many entries the page lists. */
export const LATEST_ENTRIES = 3

/** How many changes the page lists. */
export const LATEST_CHANGES = 5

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
  buildingInfo: Pick<BuildingInfoRepository, 'contacts' | 'notes'>
  changes: ChangeRepository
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
  /** Newest first, each with its periods. */
  tenancies: TenancyWithPeriods[]
  /** The flat's usage charges with their periods. */
  usageCharges: UsageChargePeriods[]
  /** Cents of financing charges added to the acquisition cost so far. */
  capitalised: number
  payments: RentPayment[]
  /** Newest first. */
  latestEntries: TransactionRow[]
  /** The latest documents by date, newest first, and how many there are. */
  documents: { latest: DocumentRow[]; count: number }
  /**
   * The building's contacts, maintenance companies first (openspec:
   * building-info), and its notes, none when nothing has been written.
   */
  building: { contacts: BuildingContact[]; notes: BuildingNotes | null }
  /**
   * The change history (openspec: change-history): whether Plus covers the
   * flat, and its latest changes, which are none when it doesn't.
   */
  changes: { covered: boolean; latest: ChangeView[] }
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
    changesCovered,
    latestChanges,
    buildingContacts,
    buildingNotes,
  ] = await Promise.all([
    deps.ownership.currentForUser(deps.userId),
    deps.tenancies.forProperty(propertyId),
    deps.amounts.forProperty(propertyId),
    deps.payments.forProperty(propertyId),
    deps.transactions.latest(propertyId, LATEST_ENTRIES),
    deps.usageCharges.forProperty(propertyId),
    deps.documents.latestForProperty(propertyId, LATEST_DOCUMENTS),
    deps.documents.countForProperty(propertyId),
    deps.changes.covered(propertyId),
    deps.changes.latest(propertyId, {
      limit: LATEST_CHANGES,
      since: historySince(deps.now()),
    }),
    deps.buildingInfo.contacts(propertyId),
    deps.buildingInfo.notes(propertyId),
  ])
  const today = isoDateInFinland(deps.now())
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
    tenancies: await withTenancyPeriods(deps, tenancies),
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
    building: {
      contacts: sortContacts(buildingContacts),
      notes: buildingNotes ?? null,
    },
    // What was recorded while Plus covered the flat stays hidden while it
    // doesn't.
    changes: {
      covered: changesCovered,
      latest: changesCovered
        ? latestChanges.map((row) => changeView(row, deps.userId))
        : [],
    },
  }
}
