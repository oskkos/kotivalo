import { createFileRoute, useRouter } from '@tanstack/react-router'
import { noticeState } from '#/components/NavigationNotice'
import { DeleteAccountPage } from '#/features/account/DeleteAccountPage'
import { getAccountDeletion } from '#/features/account/functions'
import { getOwnSubscription } from '#/features/plus-subscription/functions'
import { m } from '#/paraglide/messages.js'

// `account_` keeps this page outside the account page's route: it is its own
// page, not shown inside it.
export const Route = createFileRoute('/_authed/account_/delete')({
  loader: async () => {
    const [flats, { subscription }] = await Promise.all([
      getAccountDeletion(),
      getOwnSubscription(),
    ])
    return { ...flats, subscription }
  },
  head: () => ({ meta: [{ title: m.account_delete_page_title() }] }),
  component: DeleteAccountRoute,
})

function DeleteAccountRoute() {
  const { user } = Route.useRouteContext()
  const { deleted, staying, subscription } = Route.useLoaderData()
  const router = useRouter()
  return (
    <DeleteAccountPage
      email={user.email}
      deleted={deleted}
      staying={staying}
      subscription={subscription}
      onCancel={() => {
        void router.navigate({ to: '/account' })
      }}
      onDeleted={() => {
        void router.navigate({
          to: '/sign-in',
          state: noticeState(m.account_deleted_notice()),
        })
      }}
    />
  )
}
