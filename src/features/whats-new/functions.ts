// Server functions for what is new (openspec: whats-new).
import { createServerFn } from '@tanstack/react-start'
import { userRepository } from '#/features/authentication/user.repository.server'
import { getRequestContext } from '#/server/platform/context.server'
import { markSeenInput } from './schemas'
import { markSeen } from './whats-new.server'

export const markWhatsNewSeen = createServerFn({ method: 'POST' })
  .validator(markSeenInput)
  .handler(async ({ data }) => {
    const context = getRequestContext()
    const session = await context.auth.getSession()
    if (!session) {
      throw new Error('Not signed in')
    }
    await markSeen(
      {
        userId: session.user.id,
        seen: session.user.whatsNewSeen,
        users: userRepository(context.db),
        log: context.log,
        now: () => new Date(),
      },
      data.id,
    )
    return { ok: true as const }
  })
