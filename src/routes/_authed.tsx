// Every page under this pathless layout needs a signed-in user (spec: "Pages
// for signed-in users only"); others are sent to /sign-in.
import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'
import { useEffect } from 'react'
import { getSignedInUser } from '#/features/authentication/functions'
import { useApplyColorScheme } from '#/theme/use-color-scheme-choice'

export const Route = createFileRoute('/_authed')({
  beforeLoad: async ({ location }) => {
    const user = await getSignedInUser()
    if (!user) {
      throw redirect({ to: '/sign-in' })
    }
    // The language cookie was put back to the account's language: load the
    // page again so it renders in that language from the start (on the
    // server a redirect carrying the cookie, in the browser a full reload).
    if (user.localeReset) {
      throw redirect({ href: location.href, reloadDocument: true })
    }
    // A user without a name gives one before anything else (spec: "Asking
    // for a display name"), then comes back here.
    if (user.name === '' && location.pathname !== '/welcome') {
      throw redirect({ to: '/welcome', search: { redirect: location.href } })
    }
    return { user }
  },
  component: AuthedLayout,
})

// The account's appearance wins over this device's (spec: "Choosing the
// appearance"): after a sign-in here, or a choice made on another device,
// the cookie was put back by getSignedInUser(), and the page follows it.
function AuthedLayout() {
  const { user } = Route.useRouteContext()
  const applyColorScheme = useApplyColorScheme()
  useEffect(() => {
    applyColorScheme(user.colorScheme)
  }, [applyColorScheme, user.colorScheme])
  return <Outlet />
}
