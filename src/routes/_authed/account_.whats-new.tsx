import { createFileRoute, useRouter } from '@tanstack/react-router'
import { useCallback } from 'react'
import { markWhatsNewSeen } from '#/features/whats-new/functions'
import { WhatsNewPage } from '#/features/whats-new/WhatsNewPage'
import { clientLog } from '#/lib/client-log'
import { m } from '#/paraglide/messages.js'

// `account_` keeps this page outside the account page's route, like
// `/account/email`.
export const Route = createFileRoute('/_authed/account_/whats-new')({
  head: () => ({ meta: [{ title: m.whats_new_page_title() }] }),
  component: WhatsNewRoute,
})

function WhatsNewRoute() {
  const { user } = Route.useRouteContext()
  const router = useRouter()
  const onSeen = useCallback(
    (id: string) => {
      markWhatsNewSeen({ data: { id } })
        // The signed-in user is read again, so the dot goes away everywhere.
        .then(() => router.invalidate())
        // Shown nowhere: the entries are there, and the dot stays.
        .catch((error: unknown) => {
          clientLog.error('whats_new.seen_save_failed', {}, error)
        })
    },
    [router],
  )
  return <WhatsNewPage seen={user.whatsNewSeen} onSeen={onSeen} />
}
