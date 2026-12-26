// The server function behind the tax help page (openspec: tax-help). The logic
// is in ask-tax-question.server.ts; this checks the session and wires in the
// request context.
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { planRepository } from '#/features/plus/plan.repository.server'
import { getRequestContext } from '#/server/platform/context.server'
import { consumeLimit } from '#/server/platform/limits.server'
import { askTaxQuestion as ask } from './ask-tax-question.server'
import { taxHelpView } from './view.server'

/**
 * A question is checked against its length by the logic, which answers with a
 * reason; this only keeps an absurd request out.
 */
const input = z.object({ question: z.string().max(10_000) })

/** Answers the signed-in user's question from the guidance; nothing is stored. */
export const askTaxQuestion = createServerFn({ method: 'POST' })
  .validator(input)
  .handler(async ({ data }) => {
    const context = getRequestContext()
    const session = await context.auth.getSession()
    if (!session) {
      throw new Error('Not signed in')
    }
    const now = () => new Date()
    return ask(
      {
        userId: session.user.id,
        plans: planRepository(context.db),
        ai: context.ai,
        consumeLimit: (key, rule, amount) =>
          consumeLimit(context.db, key, rule, now(), amount),
        log: context.log,
        now,
      },
      data.question,
    )
  })

/** What the tax help page shows: whether the user may ask, and the guidance's sources. */
export const getTaxHelp = createServerFn({ method: 'GET' }).handler(
  async () => {
    const context = getRequestContext()
    const session = await context.auth.getSession()
    if (!session) {
      throw new Error('Not signed in')
    }
    return taxHelpView(
      await planRepository(context.db).hasPlus(session.user.id),
    )
  },
)
