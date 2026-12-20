// Where a form opened for a tenancy returns to (openspec: tenancies, "The page
// of another tenancy"): the Tenancy page for the flat's current tenancy and
// the tenancy's own page for another one. Pure.
import type { IsoDate } from '#/lib/dates'
import { currentTenancy, type StatusTenancy } from './status'

type Link =
  | { to: '/properties/$propertyId/tenancy'; params: { propertyId: string } }
  | {
      to: '/properties/$propertyId/tenancy/$tenancyId'
      params: { propertyId: string; tenancyId: string }
    }

/**
 * The page of `tenancy`, among the flat's `others` on `today`. The own page of
 * the current tenancy redirects to the Tenancy page too, but this link needs no
 * second load.
 */
export function tenancyPageLink(
  propertyId: string,
  tenancy: StatusTenancy & { id: string },
  others: readonly (StatusTenancy & { id: string })[],
  today: IsoDate,
): Link {
  const current = currentTenancy([tenancy, ...others], today)
  return current?.id === tenancy.id
    ? { to: '/properties/$propertyId/tenancy', params: { propertyId } }
    : {
        to: '/properties/$propertyId/tenancy/$tenancyId',
        params: { propertyId, tenancyId: tenancy.id },
      }
}
