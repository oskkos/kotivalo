import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { createProperty } from '#/features/properties/functions'
import {
  EMPTY_PROPERTY,
  PropertyForm,
} from '#/features/properties/PropertyForm'
import { FreeLimitNotice } from '#/features/plus/FreeLimitNotice'
import { getPlanStanding } from '#/features/plus/functions'
import { mayAddFlat } from '#/features/plus/standing'
import { isoDateInFinland } from '#/lib/dates'
import { formatDate } from '#/lib/format'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute('/_authed/properties/new')({
  loader: async () => ({ allowed: mayAddFlat(await getPlanStanding()) }),
  // At the free tier's limit the page explains it instead of the form.
  head: () => ({ meta: [{ title: m.property_new_page_title() }] }),
  component: NewPropertyRoute,
})

function NewPropertyRoute() {
  const { allowed } = Route.useLoaderData()
  return allowed ? <NewPropertyForm /> : <FreeLimitNotice />
}

function NewPropertyForm() {
  const router = useRouter()
  // Owned since today, unless changed.
  const [today] = useState(() => formatDate(isoDateInFinland(new Date())))
  const toList = () => {
    void router.navigate({ to: '/' })
  }
  return (
    <PropertyForm
      title={m.property_new_title()}
      initial={{ ...EMPTY_PROPERTY, ownedSince: today }}
      save={(details) => createProperty({ data: details })}
      onSaved={() => {
        void router.invalidate().then(toList)
      }}
      onClose={toList}
    />
  )
}
