// A visitor of the demo who has no role goes to the role page instead of
// signing in (openspec: public-demo).
import { redirect } from '@tanstack/react-router'
import { getDeployment } from '#/features/staging/functions'

export async function redirectToRolePageInDemo(): Promise<void> {
  if ((await getDeployment()).environment === 'demo') {
    throw redirect({ to: '/demo' })
  }
}
