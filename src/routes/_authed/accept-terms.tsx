import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { AcceptTermsPage } from '#/features/privacy/AcceptTermsPage'
import { safeRedirect } from '#/lib/redirect'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute('/_authed/accept-terms')({
  validateSearch: (search): { redirect?: string } =>
    typeof search.redirect === 'string' ? { redirect: search.redirect } : {},
  // A user who has accepted the current version has nothing to do here.
  beforeLoad: ({ context }) => {
    if (context.user.termsAccepted) {
      throw redirect({ to: '/' })
    }
  },
  head: () => ({ meta: [{ title: m.accept_terms_page_title() }] }),
  component: AcceptTermsRoute,
})

function AcceptTermsRoute() {
  const router = useRouter()
  const { redirect: target } = Route.useSearch()
  return (
    <AcceptTermsPage
      from={
        target === undefined
          ? '/accept-terms'
          : `/accept-terms?redirect=${encodeURIComponent(target)}`
      }
      onAccepted={() => {
        void router.navigate({ href: safeRedirect(target) })
      }}
    />
  )
}
