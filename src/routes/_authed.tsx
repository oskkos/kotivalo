// Every page under this pathless layout needs a signed-in user (spec: "Pages
// for signed-in users only"); others are sent to /sign-in.
import Box from '@mui/material/Box'
import {
  Outlet,
  createFileRoute,
  redirect,
  useLocation,
} from '@tanstack/react-router'
import { useEffect } from 'react'
import { SideNav } from '#/components/SideNav'
import { getSignedInUser } from '#/features/authentication/functions'
import { useApplyColorScheme } from '#/theme/use-color-scheme-choice'

/** Pages a user can open without having accepted the current terms. */
const TERMS_FREE_PATHS = [
  '/accept-terms',
  '/account',
  '/account/delete',
  '/account/email',
]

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
    // A user who hasn't accepted the current terms does so before anything
    // else (spec: "Accepting a new version of the terms"). The account pages
    // stay open, so someone who doesn't accept can still download their data
    // and delete their account. The welcome page accepts them with the name.
    if (
      user.name !== '' &&
      !user.termsAccepted &&
      !TERMS_FREE_PATHS.includes(location.pathname)
    ) {
      throw redirect({
        to: '/accept-terms',
        search: { redirect: location.href },
      })
    }
    return { user }
  },
  component: AuthedLayout,
})

// The account's appearance wins over this device's (spec: "Choosing the
// appearance"): after a sign-in here, or a choice made on another device,
// the cookie was put back by getSignedInUser(), and the page follows it.
// From 900 px the side navigation sits beside every page but the welcome
// and acceptance pages (spec: "The side navigation on wide screens"); CSS
// hides it below.
function AuthedLayout() {
  const pathname = useLocation({ select: (location) => location.pathname })
  const { user } = Route.useRouteContext()
  const applyColorScheme = useApplyColorScheme()
  useEffect(() => {
    applyColorScheme(user.colorScheme)
  }, [applyColorScheme, user.colorScheme])
  if (pathname === '/welcome' || pathname === '/accept-terms') {
    return <Outlet />
  }
  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start' }}>
      <SideNav pathname={pathname} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Outlet />
      </Box>
    </Box>
  )
}
