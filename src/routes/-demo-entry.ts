// Where the demo sends its visitors instead (openspec: public-demo).
import { redirect } from '@tanstack/react-router'
import { getDeployment } from '#/features/staging/functions'

/** A visitor who has no role goes to the role page instead of signing in. */
export async function redirectToRolePageInDemo(): Promise<void> {
  if ((await getDeployment()).environment === 'demo') {
    throw redirect({ to: '/demo' })
  }
}

/**
 * The addresses the payment provider's pages return to go to the account page:
 * nothing is sold in the demo, and it refuses reading the state again.
 */
export async function redirectToAccountInDemo(): Promise<void> {
  if ((await getDeployment()).environment === 'demo') {
    throw redirect({ to: '/account', replace: true })
  }
}
