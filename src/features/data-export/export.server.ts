// The data export's rows: the logic behind `getExportData` in functions.ts,
// with its dependencies passed in so Workers tests can drive it (openspec:
// data-export). The user's flats, archived included, are the access check;
// every other read is by their ids, so the number of queries doesn't grow
// with the flats. A flat the user formerly owned gives only its address and
// the user's own ownership periods. Other people appear by display name; no
// other user's email address is read. It only reads, so it logs nothing.
import type { UserRepository } from '#/features/authentication/user.repository.server'
import type { DepositReturnRepository } from '#/features/deposits/deposit-return.repository.server'
import type { BuildingInfoRepository } from '#/features/building-info/building-info.repository.server'
import { NOTE_KEYS } from '#/features/building-info/labels'
import { sortContacts } from '#/features/building-info/order'
import type { DocumentRepository } from '#/features/documents/document.repository.server'
import type { OwnershipRepository } from '#/features/ownership/ownership.repository.server'
import type {
  BillingRepository,
  PlusBillingRow,
} from '#/features/plus-subscription/billing.repository.server'
import { givesPlus } from '#/features/plus-subscription/state'
import type { PlanRepository } from '#/features/plus/plan.repository.server'
import { isoDateInFinland } from '#/lib/dates'
import type { Property } from '#/features/properties/property'
import type { PropertyRepository } from '#/features/properties/property.repository.server'
import {
  loadPropertyData,
  userFlats,
} from '#/features/properties/property-data.server'
import type { RecurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import type { RentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import type { RentIncreaseTerms } from '#/features/rent-increases/terms'
import type { RentIncreaseTermsRepository } from '#/features/rent-increases/terms.repository.server'
import type { TenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { deductionOf } from '#/features/transactions/deduction'
import type { TransactionRepository } from '#/features/transactions/transaction.repository.server'
import type { UsageChargeRepository } from '#/features/usage-charges/usage-charge.repository.server'
import type { ChangeRepository } from '#/features/change-history/change.repository.server'
import type {
  ExportData,
  ExportFlat,
  ExportOwnership,
  ExportRole,
  ExportSubscription,
} from './export-data'

import type { PushSubscriptionRepository } from '#/features/reminders/push-subscription.repository.server'
export interface ExportDeps {
  /** The signed-in user. */
  userId: string
  users: UserRepository
  properties: PropertyRepository
  ownership: OwnershipRepository
  tenancies: TenancyRepository
  increaseTerms: Pick<RentIncreaseTermsRepository, 'forTenancies'>
  payments: RentPaymentRepository
  depositReturns: DepositReturnRepository
  transactions: TransactionRepository
  amounts: RecurringAmountRepository
  usageCharges: UsageChargeRepository
  documents: DocumentRepository
  buildingInfo: Pick<
    BuildingInfoRepository,
    'contactsForProperties' | 'notesForProperties'
  >
  pushSubscriptions: PushSubscriptionRepository
  changes: ChangeRepository
  plans: Pick<PlanRepository, 'plusPeriod'>
  subscriptions: Pick<BillingRepository, 'findByUser'>
  now: () => Date
}

/** The terms as the export holds them, without their tenancy's id. */
function termsOf(
  terms: RentIncreaseTerms | undefined,
): Omit<RentIncreaseTerms, 'tenancyId'> | null {
  if (terms === undefined) {
    return null
  }
  return {
    reviewMonth: terms.reviewMonth,
    firstYear: terms.firstYear,
    method: terms.method,
    percentage: terms.percentage,
    referenceMonth: terms.referenceMonth,
    referenceFigure: terms.referenceFigure,
    referenceRent: terms.referenceRent,
  }
}

const flatDetails = (flat: Property) => ({
  id: flat.id,
  streetAddress: flat.streetAddress,
  postcode: flat.postcode,
  city: flat.city,
  roomCount: flat.roomCount,
  floorArea: flat.floorArea,
  housingCompanyName: flat.housingCompanyName ?? null,
  businessId: flat.businessId ?? null,
  apartmentNumber: flat.apartmentNumber ?? null,
})

/** Everything the signed-in user's export holds, with a fixed number of queries. */
export async function loadExportData(deps: ExportDeps): Promise<ExportData> {
  const [
    account,
    { accessible, archivedIds, former },
    roles,
    devices,
    changes,
    plusPeriod,
    billing,
  ] = await Promise.all([
    deps.users.accountFor(deps.userId),
    userFlats(deps, { former: true }),
    deps.properties.rolesForUser(deps.userId),
    deps.pushSubscriptions.listForExport(deps.userId),
    deps.changes.forExport(deps.userId),
    deps.plans.plusPeriod(deps.userId),
    deps.subscriptions.findByUser(deps.userId),
  ])
  if (!account) {
    throw new Error('No such account')
  }
  const ids = accessible.map((flat) => flat.id)
  const formerIds = former.map((flat) => flat.id)

  const [
    ownership,
    names,
    flatData,
    entries,
    returns,
    documents,
    contacts,
    notes,
  ] = await Promise.all([
    deps.ownership.rowsFor([...ids, ...formerIds]),
    deps.ownership.namesFor([...ids, ...formerIds]),
    loadPropertyData(deps, ids),
    deps.transactions.forProperties(ids),
    deps.depositReturns.forProperties(ids),
    deps.documents.forProperties(ids),
    deps.buildingInfo.contactsForProperties(ids),
    deps.buildingInfo.notesForProperties(ids),
  ])
  const tenancies = ids
    .flatMap((id) => flatData[id].tenancies)
    .sort((a, b) => b.validFrom.localeCompare(a.validFrom))
  const [accounts, increaseTerms] = await Promise.all([
    deps.tenancies.rentAccountsFor(tenancies.map((t) => t.id)),
    deps.increaseTerms.forTenancies(tenancies.map((t) => t.id)),
  ])
  const payments = ids.flatMap((id) => flatData[id].payments)

  const flats: ExportFlat[] = [
    ...accessible.map((flat) => ({
      ...flatDetails(flat),
      role: exportRole(roles[flat.id]),
      archived: archivedIds.has(flat.id),
    })),
    // A former flat gives its address only: its other details are the
    // current owners' now.
    ...former.map((flat) => ({
      id: flat.id,
      streetAddress: flat.streetAddress,
      postcode: flat.postcode,
      city: flat.city,
      roomCount: null,
      floorArea: null,
      housingCompanyName: null,
      businessId: null,
      apartmentNumber: null,
      role: 'former' as const,
      archived: false,
    })),
  ]

  const ownershipRows: ExportOwnership[] = []
  for (const flat of [...accessible, ...former]) {
    const isFormer = formerIds.includes(flat.id)
    // Oldest first; a former flat keeps only the user's own periods.
    for (const period of [...(ownership[flat.id] ?? [])].reverse()) {
      for (const { userId, share } of period.shares) {
        if (isFormer && userId !== deps.userId) {
          continue
        }
        ownershipRows.push({
          propertyId: flat.id,
          owner: names[userId] ?? null,
          share,
          validFrom: period.validFrom,
          validTo: period.validTo,
          reason: period.reason,
        })
      }
    }
  }

  const flatsAmounts = ids.map((id) => ({ id, amounts: flatData[id].amounts }))
  return {
    exportedAt: deps.now().toISOString(),
    account: {
      name: account.name,
      email: account.email,
      locale: account.locale,
      colorScheme: account.colorScheme,
      createdAt: account.createdAt.toISOString(),
      termsVersion: account.termsVersion,
      termsAcceptedAt: account.termsAcceptedAt?.toISOString() ?? null,
      whatsNewSeen: account.whatsNewSeen,
      plusSince: plusPeriod?.since.toISOString() ?? null,
      plusEndsAt: plusPeriod?.endsAt?.toISOString() ?? null,
      subscription: billing ? exportSubscription(billing) : null,
    },
    pushDevices: devices.map((device) => ({
      createdAt: device.createdAt.toISOString(),
      host: device.host,
    })),
    changes: changes.map((change) => ({
      createdAt: change.createdAt.toISOString(),
      streetAddress: change.streetAddress,
      kind: change.kind,
    })),
    flats,
    ownership: ownershipRows,
    tenancies: [...tenancies]
      .sort((a, b) => a.validFrom.localeCompare(b.validFrom))
      .map((t) => ({
        id: t.id,
        propertyId: t.propertyId,
        tenants: t.tenants,
        contractType: t.contractType,
        contractMade: t.contractMade,
        validFrom: t.validFrom,
        termEnd: t.termEnd,
        dueDay: t.dueDay,
        deposit: t.deposit ?? null,
        validTo: t.validTo,
        rentAccountIban: accounts[t.id]?.iban ?? null,
        rentAccountHolder: accounts[t.id]?.holder ?? null,
        reference: accounts[t.id]?.reference ?? null,
        noticeGivenBy: t.noticeGivenBy,
        noticeDate: t.noticeDate,
        increaseTerms: termsOf(increaseTerms[t.id]),
      })),
    rents: tenancies.flatMap((t) =>
      t.rent.map((p) => ({
        tenancyId: t.id,
        validFrom: p.validFrom,
        validTo: p.validTo,
        value: p.value,
        indexMonth: p.indexMonth ?? null,
        indexFigure: p.indexFigure ?? null,
      })),
    ),
    occupants: tenancies.flatMap((t) =>
      t.occupants.map((p) => ({ tenancyId: t.id, ...p })),
    ),
    tenantFees: tenancies.flatMap((t) =>
      t.fees.flatMap((fee) =>
        fee.amounts.map((p) => ({
          tenancyId: t.id,
          kind: fee.kind,
          basis: fee.basis,
          description: fee.description,
          ...p,
        })),
      ),
    ),
    rentPayments: [...payments].sort(
      (a, b) =>
        a.month.localeCompare(b.month) || a.paidOn.localeCompare(b.paidOn),
    ),
    depositReturns: returns.map((r) => ({
      propertyId: r.propertyId,
      tenancyId: r.tenancyId,
      returnedOn: r.returnedOn,
      rentKept: r.rentKept,
      damageKept: r.damageKept,
      note: r.note,
    })),
    entries: entries.map((e) => ({
      propertyId: e.propertyId,
      type: e.type,
      category: e.category,
      improvementDeduction: deductionOf(e),
      amount: e.amount,
      date: e.date,
      note: e.note,
      receipt: e.receipt,
    })),
    charges: flatsAmounts.flatMap(({ id, amounts: a }) => [
      ...a.amounts.maintenance_charge.map((p) => ({
        propertyId: id,
        kind: 'maintenance' as const,
        name: null,
        validFrom: p.validFrom,
        validTo: p.validTo,
        amount: p.value,
      })),
      ...a.financingCharges.flatMap((charge) =>
        charge.periods.map((p) => ({
          propertyId: id,
          kind: 'financing' as const,
          name: charge.name,
          validFrom: p.validFrom,
          validTo: p.validTo,
          amount: p.value,
        })),
      ),
    ]),
    monthExceptions: [
      ...tenancies.flatMap((t) =>
        t.rentExceptions.map((e) => ({
          propertyId: t.propertyId,
          kind: 'rent' as const,
          tenancyId: t.id,
          name: null,
          month: e.month,
          amount: e.amount,
          note: e.note,
        })),
      ),
      ...flatsAmounts.flatMap(({ id, amounts: a }) => [
        ...(a.exceptions.maintenance ?? []).map((e) => ({
          propertyId: id,
          kind: 'maintenance' as const,
          tenancyId: null,
          name: null,
          month: e.month,
          amount: e.amount,
          note: e.note,
        })),
        ...a.financingCharges.flatMap((charge) =>
          (a.exceptions[charge.id] ?? []).map((e) => ({
            propertyId: id,
            kind: 'financing' as const,
            tenancyId: null,
            name: charge.name,
            month: e.month,
            amount: e.amount,
            note: e.note,
          })),
        ),
      ]),
      ...ids.flatMap((id) => {
        const charges = flatData[id].usageCharges
        const nameOf = (charge: (typeof charges)[number]) =>
          `${charge.kind}:${charge.description?.toLowerCase() ?? ''}`
        const shared = (charge: (typeof charges)[number]) =>
          charges.filter((other) => nameOf(other) === nameOf(charge)).length > 1
        return charges.flatMap((charge) => {
          const since = shared(charge)
            ? charge.periods[0]?.validFrom
            : undefined
          return charge.exceptions.map((e) => ({
            propertyId: id,
            kind: 'usage_charge' as const,
            tenancyId: null,
            name: charge.description,
            usageKind: charge.kind,
            ...(since !== undefined && { usageSince: since }),
            month: e.month,
            amount: e.amount,
            note: e.note,
          }))
        })
      }),
    ],
    treatments: flatsAmounts.flatMap(({ id, amounts: a }) =>
      a.treatments.map((p) => ({
        propertyId: id,
        validFrom: p.validFrom,
        validTo: p.validTo,
        treatment: p.value,
      })),
    ),
    usageCharges: ids.flatMap((id) =>
      flatData[id].usageCharges.flatMap((charge) =>
        charge.periods.map((p) => ({
          propertyId: id,
          kind: charge.kind,
          basis: charge.basis,
          description: charge.description,
          validFrom: p.validFrom,
          validTo: p.validTo,
          amount: p.value,
        })),
      ),
    ),
    documents: documents.map((d) => ({
      id: d.id,
      propertyId: d.propertyId,
      tenancyId: d.tenancyId,
      kind: d.kind,
      category: d.category,
      name: d.name,
      date: d.date,
      filename: d.filename,
    })),
    buildingContacts: ids.flatMap((id) =>
      sortContacts(contacts.filter((c) => c.propertyId === id)).map((c) => ({
        propertyId: id,
        kind: c.kind,
        name: c.name,
        phone: c.phone,
        onCallPhone: c.onCallPhone,
        email: c.email,
        websiteUrl: c.websiteUrl,
        faultReportUrl: c.faultReportUrl,
      })),
    ),
    buildingNotes: ids.flatMap((id) => {
      const row = notes.find((n) => n.propertyId === id)
      return NOTE_KEYS.flatMap((heading) => {
        const text = row?.[heading]
        return text === null || text === undefined
          ? []
          : [{ propertyId: id, heading, text }]
      })
    }),
  }
}

/** A bought subscription, also an ended one; a payment never made is none. */
function exportSubscription(row: PlusBillingRow): ExportSubscription | null {
  const { status, interval, amount, startedAt, periodEnd } = row
  if (
    !interval ||
    amount === null ||
    !startedAt ||
    !periodEnd ||
    status === 'incomplete' ||
    status === 'incomplete_expired'
  ) {
    return null
  }
  const endsAt = row.endsAt ?? (givesPlus(status) ? null : periodEnd)
  return {
    interval,
    amount,
    startedOn: isoDateInFinland(startedAt),
    renewsOn: endsAt ? null : isoDateInFinland(periodEnd),
    endsOn: endsAt && isoDateInFinland(endsAt),
  }
}

/** A member's role carries the recording right (openspec: data-export). */
function exportRole(
  access: { role: 'owner' | 'member'; recording: boolean } | undefined,
): ExportRole {
  if (access?.role === 'owner') {
    return 'owner'
  }
  return access?.recording ? 'member_recording' : 'member'
}
