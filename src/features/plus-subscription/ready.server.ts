// What still needs the user after buying (openspec: plus-subscription, "The
// page after buying"): the flats they own whose current tenancy has no rent
// account.
import type { PropertyRepository } from '#/features/properties/property.repository.server'
import { currentTenancy } from '#/features/tenancies/status'
import type { TenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { isoDateInFinland } from '#/lib/dates'

export interface FlatWithoutAccount {
  id: string
  streetAddress: string
}

export async function flatsWithoutRentAccount(deps: {
  userId: string
  properties: Pick<PropertyRepository, 'listForUser' | 'rolesForUser'>
  tenancies: Pick<TenancyRepository, 'forProperties' | 'rentAccountsFor'>
  now: () => Date
}): Promise<FlatWithoutAccount[]> {
  const flats = await deps.properties.listForUser(deps.userId)
  const ids = flats.map((flat) => flat.id)
  const [roles, tenancies] = await Promise.all([
    deps.properties.rolesForUser(deps.userId),
    deps.tenancies.forProperties(ids),
  ])
  const today = isoDateInFinland(deps.now())
  const owned = flats.flatMap((flat) => {
    const current = currentTenancy(
      tenancies.filter((tenancy) => tenancy.propertyId === flat.id),
      today,
    )
    return roles[flat.id].role === 'owner' && current
      ? [{ flat, tenancyId: current.id }]
      : []
  })
  const accounts = await deps.tenancies.rentAccountsFor(
    owned.map(({ tenancyId }) => tenancyId),
  )
  return owned
    .filter(({ tenancyId }) => accounts[tenancyId] === undefined)
    .map(({ flat: { id, streetAddress } }) => ({ id, streetAddress }))
}
