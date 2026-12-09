// The change history's server function, called by the change history page.
// The logic is in history.server.ts; this checks the input and the session.
import { createServerFn } from '@tanstack/react-start'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { getRequestContext } from '#/server/platform/context.server'
import { changeRepository } from './change.repository.server'
import { getChangeHistory as history } from './history.server'
import { changeHistoryInput } from './schemas'

/**
 * A page of a flat's changes. Pages are protected by the signed-in layout,
 * endpoints are not: without a session this throws.
 */
export const getChangeHistory = createServerFn({ method: 'GET' })
  .validator(changeHistoryInput)
  .handler(async ({ data }) => {
    const context = getRequestContext()
    const session = await context.auth.getSession()
    if (!session) {
      throw new Error('Not signed in')
    }
    return history(
      {
        userId: session.user.id,
        sharing: sharingRepository(context.db),
        changes: changeRepository(context.db),
        now: () => new Date(),
      },
      data.propertyId,
      data.before,
    )
  })
