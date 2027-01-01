import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { openReadyPage } from '#/features/plus-subscription/functions'
import {
  PaymentConfirming,
  PlusReadyPage,
} from '#/features/plus-subscription/PlusReadyPage'
import { redirectToAccountInDemo } from '../-demo-entry'
import { m } from '#/paraglide/messages.js'

// `plus_` keeps this page outside the purchase page's route. The loader reads
// the state from the payment provider: the user has just returned from it.
export const Route = createFileRoute('/_authed/plus_/ready')({
  loader: async () => {
    await redirectToAccountInDemo()
    const page = await openReadyPage()
    if (!page.hasProvider) {
      throw redirect({ to: '/account' })
    }
    if (page.show === 'purchase') {
      throw redirect({ to: '/plus' })
    }
    return page
  },
  head: () => ({ meta: [{ title: m.plus_page_title() }] }),
  component: PlusReadyRoute,
})

function PlusReadyRoute() {
  const { show, flats } = Route.useLoaderData()
  const router = useRouter()
  return show === 'ready' ? (
    <PlusReadyPage flats={flats} />
  ) : (
    <PaymentConfirming onCheck={() => router.invalidate()} />
  )
}
