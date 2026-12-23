import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { getOwnSubscription } from '#/features/plus-subscription/functions'
import { WithdrawPage } from '#/features/plus-subscription/WithdrawPage'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute('/_authed/plus_/withdraw')({
  loader: async () => {
    const { subscription } = await getOwnSubscription()
    if (!subscription?.canWithdraw) {
      throw redirect({ to: '/account' })
    }
    return { subscription }
  },
  head: () => ({ meta: [{ title: m.plus_withdraw_page_title() }] }),
  component: WithdrawRoute,
})

function WithdrawRoute() {
  const { subscription } = Route.useLoaderData()
  const { user } = Route.useRouteContext()
  const router = useRouter()
  return (
    <WithdrawPage
      subscription={subscription}
      name={user.name}
      email={user.email}
      onBack={() => {
        void router
          .navigate({ to: '/account' })
          // Plus may have ended: the pages read the plan again.
          .then(() => router.invalidate())
      }}
    />
  )
}
