// Every page under this pathless layout needs a signed-in user (spec: "Pages
// for signed-in users only"); others are sent to /sign-in.
import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'
import { SignedInFrame } from '#/components/SignedInFrame'
import { redirectToRolePageInDemo } from './-demo-entry'
import { getSignedInUser } from '#/features/authentication/functions'
import { signedInContext } from '#/features/authentication/signed-in-context'

export const Route = createFileRoute('/_authed')({
  beforeLoad: async ({ location }) => {
    const user = await getSignedInUser()
    if (!user) {
      await redirectToRolePageInDemo()
      throw redirect({ to: '/sign-in' })
    }
    return signedInContext(user, location)
  },
  component: AuthedLayout,
})

function AuthedLayout() {
  const { user } = Route.useRouteContext()
  return (
    <SignedInFrame colorScheme={user.colorScheme} hasNews={user.hasNews}>
      <Outlet />
    </SignedInFrame>
  )
}
