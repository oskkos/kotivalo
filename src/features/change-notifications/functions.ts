// Server functions for the change notifications switch (openspec:
// change-notifications).
import { createServerFn } from '@tanstack/react-start'
import { getRequestContext } from '#/server/platform/context.server'
import { changeNotificationsInput } from './schemas'
import { setChangeNotifications as set } from './settings.server'
import { changeNotificationSettingRepository } from './setting.repository.server'

/** Turns all of the user's change notifications on or off. */
export const setChangeNotifications = createServerFn({ method: 'POST' })
  .validator(changeNotificationsInput)
  .handler(async ({ data }) => {
    const context = getRequestContext()
    const session = await context.auth.getSession()
    if (!session) {
      throw new Error('Not signed in')
    }
    return set(
      {
        userId: session.user.id,
        setting: changeNotificationSettingRepository(context.db),
        log: context.log,
        now: () => new Date(),
      },
      data.on,
    )
  })
