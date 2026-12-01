import { createFileRoute, useRouter } from '@tanstack/react-router'
import { BottomNav } from '#/components/BottomNav'
import { AccountPage } from '#/features/account/AccountPage'
import { signOut } from '#/features/authentication/functions'
import { m } from '#/paraglide/messages.js'
import { useApplyColorScheme } from '#/theme/use-color-scheme-choice'

export const Route = createFileRoute('/_authed/account')({
  head: () => ({ meta: [{ title: m.account_page_title() }] }),
  component: AccountRoute,
})

function AccountRoute() {
  const { user } = Route.useRouteContext()
  const router = useRouter()
  const applyColorScheme = useApplyColorScheme()
  return (
    <AccountPage
      name={user.name}
      email={user.email}
      locale={user.locale}
      colorScheme={user.colorScheme}
      bottomNav={<BottomNav current="account" />}
      onDeleteAccount={() => {
        void router.navigate({ to: '/account/delete' })
      }}
      onSignOut={() => {
        void signOut().then(() => {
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
  )
}
