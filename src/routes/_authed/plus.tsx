import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { getOwnSubscription } from '#/features/plus-subscription/functions'
import { PurchasePage } from '#/features/plus-subscription/PurchasePage'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute('/_authed/plus')({
  loader: async () => {
    const { forSale, hasPlus } = await getOwnSubscription()
    if (!forSale || hasPlus) {
      throw redirect({ to: '/account' })
    }
  },
  head: () => ({ meta: [{ title: m.plus_page_title() }] }),
  component: PlusRoute,
})

function PlusRoute() {
  const router = useRouter()
  return (
    <PurchasePage
      onBack={() => {
        void router.navigate({ to: '/account' })
      }}
    />
  )
}
