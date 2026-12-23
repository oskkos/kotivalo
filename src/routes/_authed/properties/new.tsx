import { createFileRoute, useRouter } from '@tanstack/react-router'
import { createProperty } from '#/features/properties/functions'
import {
  EMPTY_PROPERTY,
  PropertyForm,
} from '#/features/properties/PropertyForm'
import { FreeLimitNotice } from '#/features/plus/FreeLimitNotice'
import { getPlanStanding } from '#/features/plus/functions'
import { mayAddFlat } from '#/features/plus/standing'
import { getOwnSubscription } from '#/features/plus-subscription/functions'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute('/_authed/properties/new')({
  loader: async () => {
    const [standing, { forSale }] = await Promise.all([
      getPlanStanding(),
      getOwnSubscription(),
    ])
    return { allowed: mayAddFlat(standing), forSale }
  },
  // At the free tier's limit the page explains it instead of the form.
  head: () => ({ meta: [{ title: m.property_new_page_title() }] }),
  component: NewPropertyRoute,
})

function NewPropertyRoute() {
  const { allowed, forSale } = Route.useLoaderData()
  return allowed ? <NewPropertyForm /> : <FreeLimitNotice forSale={forSale} />
}

function NewPropertyForm() {
  const router = useRouter()
  const toList = () => {
    void router.navigate({ to: '/' })
  }
  // After saving, the new flat's page: the tenant and the charges come next.
  const toFlat = (propertyId: string | undefined) => {
    if (propertyId === undefined) {
      toList()
      return
    }
    void router.navigate({
      to: '/properties/$propertyId',
      params: { propertyId },
    })
  }
  return (
    <PropertyForm
      title={m.property_new_title()}
      initial={{ ...EMPTY_PROPERTY, ownedSince: '' }}
      save={(details) =>
        createProperty({
          data: { ...details, ownedSince: details.ownedSince ?? '' },
        })
      }
      onSaved={(id) => {
        void router.invalidate().then(() => {
          toFlat(id)
        })
      }}
      onClose={toList}
    />
  )
}
