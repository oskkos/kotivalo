// Server functions for Kotivalo Plus and the free tier (openspec: plus). The
// pages read the user's standing here; the writes check the same rule in SQL.
import { createServerFn } from '@tanstack/react-start'
import { getRequestContext } from '#/server/platform/context.server'
import { planRepository } from './plan.repository.server'
import {
  chooseActiveFlat as choose,
  getPlanStatus as status,
  type PlusDeps,
} from './plus.server'
import { chooseActiveFlatInput } from './schemas'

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

/** The signed-in user's dependencies; without a session this throws. */
async function plusDeps(): Promise<PlusDeps> {
  const context = getRequestContext()
  const session = await context.auth.getSession()
  if (!session) {
    throw new Error('Not signed in')
  }
  return {
    userId: session.user.id,
    plans: planRepository(context.db),
    log: context.log,
    now: () => new Date(),
  }
}

/** The account page's Kotivalo Plus card. */
export const getPlanStatus = createServerFn({ method: 'GET' }).handler(
  async () => status(await plusDeps()),
)

export const chooseActiveFlat = createServerFn({ method: 'POST' })
  .validator(chooseActiveFlatInput)
  .handler(async ({ data }) => choose(await plusDeps(), data.propertyId))
