// Server functions for the privacy capability, called by the acceptance page.
import { createServerFn } from '@tanstack/react-start'
import { userRepository } from '#/features/authentication/user.repository.server'
import { getRequestContext } from '#/server/platform/context.server'
import { acceptCurrentTerms } from './acceptance.server'

export const acceptTerms = createServerFn({ method: 'POST' }).handler(
  async () => {
    const context = getRequestContext()
    const session = await context.auth.getSession()
    if (!session) {
      throw new Error('Not signed in')
    }
    return acceptCurrentTerms({
      userId: session.user.id,
      users: userRepository(context.db),
      log: context.log,
      now: () => new Date(),
    })
  },
)
