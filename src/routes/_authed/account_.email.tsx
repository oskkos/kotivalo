import { createFileRoute, useRouter } from '@tanstack/react-router'
import { noticeState } from '#/components/NavigationNotice'
import { ChangeEmailPage } from '#/features/account/ChangeEmailPage'
import { getPendingInvitationCount } from '#/features/account/functions'
import { m } from '#/paraglide/messages.js'

// `account_` keeps this page outside the account page's route, like
// `/account/delete`.
export const Route = createFileRoute('/_authed/account_/email')({
  loader: () => getPendingInvitationCount(),
  head: () => ({ meta: [{ title: m.account_email_page_title() }] }),
  component: ChangeEmailRoute,
})

function ChangeEmailRoute() {
  const { user } = Route.useRouteContext()
  const pendingInvitations = Route.useLoaderData()
  const router = useRouter()
  return (
    <ChangeEmailPage
      email={user.email}
      pendingInvitations={pendingInvitations}
      onCancel={() => {
        void router.navigate({ to: '/account' })
      }}
      onChanged={() => {
        // A full navigation would also work; the session's user is read again
        // by the route context on the account page.
        void router.invalidate().then(() =>
          router.navigate({
            to: '/account',
            state: noticeState(m.account_email_changed_notice()),
          }),
        )
      }}
    />
  )
}
