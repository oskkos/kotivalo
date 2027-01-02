import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import {
  getOwnSubscription,
  getSeller,
} from '#/features/plus-subscription/functions'
import { PurchasePage } from '#/features/plus-subscription/PurchasePage'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute('/_authed/plus')({
  loader: async () => {
    const { forSale, hasPlus } = await getOwnSubscription()
    if (!forSale || hasPlus) {
      throw redirect({ to: '/account' })
    }
    return { seller: await getSeller() }
  },
  head: () => ({ meta: [{ title: m.plus_page_title() }] }),
  component: PlusRoute,
})

function PlusRoute() {
  const router = useRouter()
  const { seller } = Route.useLoaderData()
  return (
    <PurchasePage
      seller={seller}
      onBack={() => {
        void router.navigate({ to: '/account' })
      }}
    />
  )
}
