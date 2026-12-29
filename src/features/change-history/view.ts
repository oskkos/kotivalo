// How a recorded change reads (openspec: change-history, "How a change
// reads"): the person, the details of its subject as the data is now, and
// the page it links to. Pure: the texts come from messages in the components.
import type { ChargeKind } from '#/lib/charges'
import type { Tenant } from '#/lib/tenant-names'
import type {
  DocumentKind,
  TransactionCategory,
  TransactionType,
} from '#/server/db/schema'
import type { ChangeRow } from './change'
import { CHANGE_KINDS, isChangeKind, type ChangeKind } from './kinds'

/** The subject's details from the current data. */
export type ChangeDetails =
  | {
      type: 'entry'
      entryType: TransactionType
      category: TransactionCategory
      amount: number
    }
  | { type: 'payment'; month: string; amount: number }
  /** A year's rent marked as paid: the year, not the one payment's amount. */
  | { type: 'payment_year'; year: number }
  | { type: 'document'; name: string; documentKind: DocumentKind }
  | { type: 'tenancy'; tenants: Tenant[]; depositReturned: boolean }
  | { type: 'usage_charge'; chargeKind: ChargeKind; description: string | null }

export interface ChangeView {
  id: string
  /**
   * `null` for a kind the server doesn't know (a row of a later version). A
   * page left open over a deploy can get a kind of the new server that it
   * doesn't know itself, so the UI checks with `isChangeKind` too.
   */
  kind: ChangeKind | null
  createdAt: Date
  /** The viewer made the change: shown as *Sinä*. */
  own: boolean
  /** The other person's name; `null` for a deleted account. */
  actorName: string | null
  /** `null` when the change has no subject or the subject is deleted. */
  details: ChangeDetails | null
  subjectId: string | null
  /** The tenancy of a rent payment, for its link. */
  paymentTenancyId: string | null
}

function detailsOf(row: ChangeRow): ChangeDetails | null {
  if (row.entry) {
    return {
      type: 'entry',
      entryType: row.entry.type,
      category: row.entry.category,
      amount: row.entry.amount,
    }
  }
  if (row.payment && row.kind === 'rent_payment.year_recorded') {
    return { type: 'payment_year', year: Number(row.payment.month.slice(0, 4)) }
  }
  if (row.payment) {
    return {
      type: 'payment',
      month: row.payment.month,
      amount: row.payment.amount,
    }
  }
  if (row.document) {
    return {
      type: 'document',
      name: row.document.name,
      documentKind: row.document.kind,
    }
  }
  if (row.tenancy) {
    return {
      type: 'tenancy',
      tenants: row.tenancy.tenants,
      depositReturned: row.tenancy.depositReturned,
    }
  }
  if (row.usageCharge) {
    return {
      type: 'usage_charge',
      chargeKind: row.usageCharge.kind,
      description: row.usageCharge.description,
    }
  }
  return null
}

export function changeView(row: ChangeRow, viewerId: string): ChangeView {
  return {
    id: row.id,
    kind: isChangeKind(row.kind) ? row.kind : null,
    createdAt: row.createdAt,
    own: row.actorId === viewerId,
    actorName: row.actorName,
    details: detailsOf(row),
    subjectId: row.subjectId,
    paymentTenancyId: row.payment?.tenancyId ?? null,
  }
}

/**
 * Where a change links to: a page that still exists (a record's page needs
 * the record), or none. A route path with its params, for `<Link>`.
 */
export type ChangeLink =
  | {
      to: '/properties/$propertyId/transactions/$transactionId'
      params: { propertyId: string; transactionId: string }
    }
  | {
      to: '/properties/$propertyId/rent/$tenancyId/$month'
      params: { propertyId: string; tenancyId: string; month: string }
    }
  | {
      to: '/properties/$propertyId/rent'
      params: { propertyId: string }
      search: { year: number }
    }
  | {
      to: '/properties/$propertyId/documents/$documentId'
      params: { propertyId: string; documentId: string }
    }
  | {
      to: '/properties/$propertyId/tenancy/$tenancyId'
      params: { propertyId: string; tenancyId: string }
    }
  | {
      to: '/properties/$propertyId/tenancy/$tenancyId/deposit'
      params: { propertyId: string; tenancyId: string }
    }
  | {
      to: '/properties/$propertyId/usage-charges/$usageChargeId'
      params: { propertyId: string; usageChargeId: string }
    }
  | { to: '/properties/$propertyId/amounts'; params: { propertyId: string } }
  | { to: '/properties/$propertyId/sharing'; params: { propertyId: string } }

export function changeLink(
  view: ChangeView,
  propertyId: string,
): ChangeLink | null {
  if (!isChangeKind(view.kind)) {
    return null
  }
  const { page } = CHANGE_KINDS[view.kind]
  const { subjectId, details } = view
  switch (page) {
    case 'entry':
      return subjectId && details?.type === 'entry'
        ? {
            to: '/properties/$propertyId/transactions/$transactionId',
            params: { propertyId, transactionId: subjectId },
          }
        : null
    case 'payment_month':
      return details?.type === 'payment' && view.paymentTenancyId
        ? {
            to: '/properties/$propertyId/rent/$tenancyId/$month',
            params: {
              propertyId,
              tenancyId: view.paymentTenancyId,
              month: details.month,
            },
          }
        : null
    case 'payment_year':
      return details?.type === 'payment_year'
        ? {
            to: '/properties/$propertyId/rent',
            params: { propertyId },
            search: { year: details.year },
          }
        : null
    case 'document':
      return subjectId && details?.type === 'document'
        ? {
            to: '/properties/$propertyId/documents/$documentId',
            params: { propertyId, documentId: subjectId },
          }
        : null
    case 'tenancy':
      // The tenancy's own page, which leads to the Tenancy page for the
      // current one.
      return subjectId && details?.type === 'tenancy'
        ? {
            to: '/properties/$propertyId/tenancy/$tenancyId',
            params: { propertyId, tenancyId: subjectId },
          }
        : null
    case 'deposit_return':
      // The deposit return's page, only while the return exists.
      return subjectId && details?.type === 'tenancy' && details.depositReturned
        ? {
            to: '/properties/$propertyId/tenancy/$tenancyId/deposit',
            params: { propertyId, tenancyId: subjectId },
          }
        : null
    case 'usage_charge':
      return subjectId && details?.type === 'usage_charge'
        ? {
            to: '/properties/$propertyId/usage-charges/$usageChargeId',
            params: { propertyId, usageChargeId: subjectId },
          }
        : null
    case 'amounts':
      return { to: '/properties/$propertyId/amounts', params: { propertyId } }
    case 'ownership':
      return { to: '/properties/$propertyId/sharing', params: { propertyId } }
    case 'none':
      return null
  }
}
