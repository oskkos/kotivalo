import { createFileRoute, redirect } from '@tanstack/react-router'
import { NavigationNotice } from '#/components/NavigationNotice'
import { getSignedInUser } from '#/features/authentication/functions'
import { SignInPage } from '#/features/authentication/SignInPage'
import { redirectToRolePageInDemo } from './-demo-entry'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute('/sign-in')({
  // A signed-in user has nothing to do here.
  beforeLoad: async () => {
    if (await getSignedInUser()) {
      throw redirect({ to: '/' })
    }
    await redirectToRolePageInDemo()
  },
  head: () => ({ meta: [{ title: m.sign_in_page_title() }] }),
  // After deleting one's account the notice says it is gone.
  component: () => (
    <>
      <SignInPage />
      <NavigationNotice />
    </>
  ),
})
