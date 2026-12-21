import { createFileRoute, notFound, useRouter } from '@tanstack/react-router'
import { z } from 'zod'
import { NotFoundView } from '#/components/NotFoundView'
import { getLedger } from '#/features/ledger/functions'
import { LedgerPage } from '#/features/ledger/LedgerPage'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute('/_authed/properties/$propertyId/ledger')({
  validateSearch: z.object({
    year: z.number().int().min(2000).max(2100).optional(),
  }),
  loaderDeps: ({ search }) => ({ year: search.year }),
  loader: async ({ params, deps }) => {
    const view = await getLedger({
      data: { propertyId: params.propertyId, year: deps.year },
    })
    if (!view.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    return view
  },
  head: () => ({ meta: [{ title: m.ledger_page_title() }] }),
  component: LedgerRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_property_not_found_title()}
      text={m.reason_property_not_found()}
      backLabel={m.property_back_to_list()}
    />
  ),
})

function LedgerRoute() {
  const view = Route.useLoaderData()
  const { propertyId } = Route.useParams()
  const router = useRouter()
  return (
    <LedgerPage
      view={view}
      onBack={() => {
        void router.navigate({
          to: '/properties/$propertyId',
          params: { propertyId },
        })
      }}
      onYear={(year) => {
        void router.navigate({
          to: '/properties/$propertyId/ledger',
          params: { propertyId },
          search: { year },
        })
      }}
    />
  )
}
