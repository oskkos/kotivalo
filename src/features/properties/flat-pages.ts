// A flat's pages in the menu beside them on wide screens (openspec:
// navigation, "A flat's pages in a menu on wide screens"): the menu's items
// in order, and for every route of a flat the item it belongs to.
import type { RegisteredRouter } from '@tanstack/react-router'
import { m } from '#/paraglide/messages.js'

export const FLAT_PAGES = [
  {
    key: 'details',
    to: '/properties/$propertyId',
    label: () => m.flat_details_title(),
  },
  {
    key: 'tenancy',
    to: '/properties/$propertyId/tenancy',
    label: () => m.tenancy_title(),
  },
  {
    key: 'rent',
    to: '/properties/$propertyId/rent',
    label: () => m.rent_payments_title(),
  },
  {
    key: 'transactions',
    to: '/properties/$propertyId/transactions',
    label: () => m.transactions_title(),
  },
  {
    key: 'ledger',
    to: '/properties/$propertyId/ledger',
    label: () => m.ledger_title(),
  },
  {
    key: 'amounts',
    to: '/properties/$propertyId/amounts',
    label: () => m.amounts_title(),
  },
  {
    key: 'usage-charges',
    to: '/properties/$propertyId/usage-charges',
    label: () => m.usage_charges_title(),
  },
  {
    key: 'documents',
    to: '/properties/$propertyId/documents',
    label: () => m.documents_title(),
  },
  {
    key: 'sharing',
    to: '/properties/$propertyId/sharing',
    label: () => m.ownership_title(),
  },
] as const

export type FlatPageKey = (typeof FLAT_PAGES)[number]['key']

type FlatRouteId = Extract<
  keyof RegisteredRouter['routesById'],
  `/_authed/properties/$propertyId/${string}`
>

/**
 * Every route of a flat: the menu's item it is under, `none` for a page with
 * the menu and no item of its own, `form` for one without the menu. A new
 * route doesn't compile before it is listed here.
 */
const PLACE: Record<FlatRouteId, FlatPageKey | 'none' | 'form'> = {
  '/_authed/properties/$propertyId/': 'details',
  '/_authed/properties/$propertyId/changes': 'none',
  '/_authed/properties/$propertyId/edit': 'form',
  '/_authed/properties/$propertyId/building/contacts/new': 'form',
  '/_authed/properties/$propertyId/building/contacts/$contactId': 'form',
  '/_authed/properties/$propertyId/building/notes': 'form',
  '/_authed/properties/$propertyId/sharing': 'sharing',
  '/_authed/properties/$propertyId/ledger': 'ledger',
  '/_authed/properties/$propertyId/tenancy/': 'tenancy',
  '/_authed/properties/$propertyId/tenancy/new': 'form',
  '/_authed/properties/$propertyId/tenancy/$tenancyId/': 'tenancy',
  '/_authed/properties/$propertyId/tenancy/$tenancyId/edit': 'form',
  '/_authed/properties/$propertyId/tenancy/$tenancyId/end': 'form',
  '/_authed/properties/$propertyId/tenancy/$tenancyId/ending': 'form',
  '/_authed/properties/$propertyId/tenancy/$tenancyId/deposit': 'form',
  '/_authed/properties/$propertyId/tenancy/$tenancyId/rent': 'form',
  '/_authed/properties/$propertyId/tenancy/$tenancyId/increase': 'form',
  '/_authed/properties/$propertyId/tenancy/$tenancyId/one-off': 'form',
  '/_authed/properties/$propertyId/tenancy/$tenancyId/fees/new': 'form',
  '/_authed/properties/$propertyId/tenancy/$tenancyId/fees/$feeId': 'form',
  '/_authed/properties/$propertyId/rent/': 'rent',
  '/_authed/properties/$propertyId/rent/$tenancyId/$month': 'rent',
  '/_authed/properties/$propertyId/transactions/': 'transactions',
  '/_authed/properties/$propertyId/transactions/$transactionId/':
    'transactions',
  '/_authed/properties/$propertyId/transactions/$transactionId/edit': 'form',
  '/_authed/properties/$propertyId/charges': 'amounts',
  '/_authed/properties/$propertyId/amounts/': 'amounts',
  '/_authed/properties/$propertyId/amounts/$kind': 'form',
  '/_authed/properties/$propertyId/amounts/treatment': 'form',
  '/_authed/properties/$propertyId/amounts/one-off': 'form',
  '/_authed/properties/$propertyId/amounts/financing/new': 'form',
  '/_authed/properties/$propertyId/amounts/financing/$chargeId': 'form',
  '/_authed/properties/$propertyId/usage-charges/': 'usage-charges',
  '/_authed/properties/$propertyId/usage-charges/months': 'usage-charges',
  '/_authed/properties/$propertyId/usage-charges/new': 'form',
  '/_authed/properties/$propertyId/usage-charges/one-off': 'form',
  '/_authed/properties/$propertyId/usage-charges/$usageChargeId': 'form',
  '/_authed/properties/$propertyId/documents/': 'documents',
  '/_authed/properties/$propertyId/documents/new': 'form',
  '/_authed/properties/$propertyId/documents/$documentId/': 'documents',
  '/_authed/properties/$propertyId/documents/$documentId/edit': 'form',
  '/_authed/properties/$propertyId/documents/$documentId/charges': 'form',
  '/_authed/properties/$propertyId/documents/$documentId/summary': 'form',
}

const isFlatRoute = (id: string): id is FlatRouteId => id in PLACE

/** Where a route is in the menu, or undefined when it has no menu. */
export function menuPlace(routeId: string): FlatPageKey | 'none' | undefined {
  const place = isFlatRoute(routeId) ? PLACE[routeId] : 'form'
  return place === 'form' ? undefined : place
}
