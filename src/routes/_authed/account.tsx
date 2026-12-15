import { createFileRoute, useRouter } from '@tanstack/react-router'
import { BottomNav } from '#/components/BottomNav'
import { NavigationNotice } from '#/components/NavigationNotice'
import { AccountPage } from '#/features/account/AccountPage'
import { signOut } from '#/features/authentication/functions'
import { getPlanStatus } from '#/features/plus/functions'
import { getReminderSettings } from '#/features/reminders/functions'
import { currentSubscription, unsubscribe } from '#/lib/push'
import { PlusCard } from '#/features/plus/PlusCard'
import { m } from '#/paraglide/messages.js'
import { useApplyColorScheme } from '#/theme/use-color-scheme-choice'

export const Route = createFileRoute('/_authed/account')({
  loader: async () => {
    const [planStatus, reminders] = await Promise.all([
      getPlanStatus(),
      getReminderSettings(),
    ])
    return { planStatus, reminders }
  },
  head: () => ({ meta: [{ title: m.account_page_title() }] }),
  component: AccountRoute,
})

function AccountRoute() {
  const { user } = Route.useRouteContext()
  const { planStatus, reminders } = Route.useLoaderData()
  const router = useRouter()
  const applyColorScheme = useApplyColorScheme()
  return (
    <>
      <NavigationNotice />
      <AccountPage
        name={user.name}
        email={user.email}
        locale={user.locale}
        colorScheme={user.colorScheme}
        bottomNav={<BottomNav current="account" />}
        plusCard={<PlusCard status={planStatus} />}
        reminderEmails={reminders.reminderEmails}
        hasCoveredFlat={reminders.hasCoveredFlat}
        pushPublicKey={reminders.pushPublicKey}
        onChangeEmail={() => {
          void router.navigate({ to: '/account/email' })
        }}
        onDeleteAccount={() => {
          void router.navigate({ to: '/account/delete' })
        }}
        onSignOut={() => {
          void signOutDevice().then(() => {
            window.location.assign('/sign-in')
          })
        }}
        // The server stored the language and set the cookie, so a reload
        // renders the page in it. Not Paraglide's setLocale(): it reads the
        // already-changed cookie as the current language and skips the reload.
        onNameSaved={() => router.invalidate()}
        onLanguageChanged={() => {
          window.location.reload()
        }}
        // Stored and in the cookie already: switch the open page, then reload
        // the signed-in user so the layout keeps the new appearance.
        onColorSchemeChanged={(scheme) => {
          applyColorScheme(scheme)
          void router.invalidate()
        }}
      />
    </>
  )
}

/**
 * Signs out, turning off this browser's push reminders first in the same
 * request, then unsubscribing the browser, so a shared device gets no more
 * notifications for this account.
 */
async function signOutDevice(): Promise<void> {
  const subscription = await currentSubscription().catch(() => undefined)
  await signOut({
    data:
      subscription === undefined ? {} : { pushEndpoint: subscription.endpoint },
  })
  await unsubscribe().catch(() => undefined)
}
