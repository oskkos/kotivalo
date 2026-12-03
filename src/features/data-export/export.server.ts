// The data export's rows: the logic behind `getExportData` in functions.ts,
// with its dependencies passed in so Workers tests can drive it (openspec:
// data-export). The user's flats, archived included, are the access check;
// every other read is by their ids, so the number of queries doesn't grow
// with the flats. A flat the user formerly owned gives only its address and
// the user's own ownership periods. Other people appear by display name; no
// other user's email address is read. It only reads, so it logs nothing.
import type { UserRepository } from '#/features/authentication/user.repository.server'
import type { DepositReturnRepository } from '#/features/deposits/deposit-return.repository.server'
import type { DocumentRepository } from '#/features/documents/document.repository.server'
import type { OwnershipRepository } from '#/features/ownership/ownership.repository.server'
import type { Property } from '#/features/properties/property'
import type { PropertyRepository } from '#/features/properties/property.repository.server'
import type { RecurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import type { RentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import type { TenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import type { TransactionRepository } from '#/features/transactions/transaction.repository.server'
import type { UsageChargeRepository } from '#/features/usage-charges/usage-charge.repository.server'
import type { ExportData, ExportFlat, ExportOwnership } from './export-data'

export interface ExportDeps {
  /** The signed-in user. */
  userId: string
  users: UserRepository
  properties: PropertyRepository
  ownership: OwnershipRepository
  tenancies: TenancyRepository
  payments: RentPaymentRepository
  depositReturns: DepositReturnRepository
  transactions: TransactionRepository
  amounts: RecurringAmountRepository
  usageCharges: UsageChargeRepository
  documents: DocumentRepository
  now: () => Date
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
  const [account, active, archived, former, roles] = await Promise.all([
    deps.users.accountFor(deps.userId),
    deps.properties.listForUser(deps.userId),
    deps.properties.listArchivedForUser(deps.userId),
    deps.properties.listFormerlyOwnedForUser(deps.userId),
    deps.properties.rolesForUser(deps.userId),
  ])
  if (!account) {
    throw new Error('No such account')
  }
  const accessible = [...active, ...archived]
  const ids = accessible.map((flat) => flat.id)
  const formerIds = former.map((flat) => flat.id)

  const [ownership, names, tenancies, payments, amounts, usage] =
    await Promise.all([
      deps.ownership.rowsFor([...ids, ...formerIds]),
      deps.ownership.namesFor([...ids, ...formerIds]),
      deps.tenancies.forProperties(ids),
      deps.payments.forProperties(ids),
      deps.amounts.forProperties(ids),
      deps.usageCharges.forProperties(ids),
    ])
  const tenancyIds = tenancies.map((t) => t.id)
  const [entries, returns, documents, rents, rentExceptions, occupants, fees] =
    await Promise.all([
      deps.transactions.forProperties(ids),
      deps.depositReturns.forProperties(ids),
      deps.documents.forProperties(ids),
      deps.tenancies.rentsFor(tenancyIds),
      deps.tenancies.rentExceptionsFor(tenancyIds),
      deps.tenancies.occupantsFor(tenancyIds),
      deps.tenancies.feesFor(tenancyIds),
    ])

  const archivedIds = new Set(archived.map((flat) => flat.id))
  const flats: ExportFlat[] = [
    ...accessible.map((flat) => ({
      ...flatDetails(flat),
      role: roles[flat.id] ?? 'member',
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

  const flatsAmounts = ids.map((id) => ({ id, amounts: amounts[id] }))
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
    },
    flats,
    ownership: ownershipRows,
    tenancies: [...tenancies]
      .sort((a, b) => a.validFrom.localeCompare(b.validFrom))
      .map((t) => ({
        id: t.id,
        propertyId: t.propertyId,
        tenantName: t.tenantName,
        tenantPhone: t.tenantPhone,
        tenantEmail: t.tenantEmail,
        contractType: t.contractType,
        contractMade: t.contractMade,
        validFrom: t.validFrom,
        termEnd: t.termEnd,
        dueDay: t.dueDay,
        deposit: t.deposit ?? null,
        validTo: t.validTo,
        noticeGivenBy: t.noticeGivenBy,
        noticeDate: t.noticeDate,
      })),
    rents: tenancyIds.flatMap((tenancyId) =>
      (rents[tenancyId] ?? []).map((p) => ({ tenancyId, ...p })),
    ),
    occupants: tenancyIds.flatMap((tenancyId) =>
      (occupants[tenancyId] ?? []).map((p) => ({ tenancyId, ...p })),
    ),
    tenantFees: tenancyIds.flatMap((tenancyId) =>
      (fees[tenancyId] ?? []).flatMap((fee) =>
        fee.amounts.map((p) => ({
          tenancyId,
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
      ...tenancyIds.flatMap((tenancyId) =>
        (rentExceptions[tenancyId] ?? []).map((e) => ({
          propertyId:
            tenancies.find((t) => t.id === tenancyId)?.propertyId ?? '',
          kind: 'rent' as const,
          tenancyId,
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
      usage[id].flatMap((charge) =>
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
      name: d.name,
      date: d.date,
      filename: d.filename,
    })),
  }
}
