// Server functions for Kotivalo Plus and the free tier (openspec: plus). The
// pages read the user's standing here; the writes check the same rule in SQL.
import { createServerFn } from '@tanstack/react-start'
import { getRequestContext } from '#/server/platform/context.server'
import { planRepository } from './plan.repository.server'

/** The user's plan and standing on each flat they have access to. */
export const getPlanStanding = createServerFn({ method: 'GET' }).handler(
  async () => {
    const context = getRequestContext()
    const session = await context.auth.getSession()
    if (!session) {
      throw new Error('Not signed in')
    }
    return planRepository(context.db).summary(session.user.id)
  },
)
