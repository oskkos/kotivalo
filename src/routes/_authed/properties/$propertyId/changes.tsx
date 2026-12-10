import { createFileRoute, notFound, useRouter } from '@tanstack/react-router'
import { NotFoundView } from '#/components/NotFoundView'
import { ChangeHistoryPage } from '#/features/change-history/ChangeHistoryPage'
import { getChangeHistory } from '#/features/change-history/functions'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute('/_authed/properties/$propertyId/changes')(
  {
    loader: async ({ params }) => {
      const first = await getChangeHistory({
        data: { propertyId: params.propertyId },
      })
      if (!first.ok) {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
        throw notFound()
      }
      return { first }
    },
    head: () => ({ meta: [{ title: m.change_page_title() }] }),
    component: ChangesRoute,
    notFoundComponent: () => (
      <NotFoundView
        title={m.reason_property_not_found_title()}
        text={m.reason_property_not_found()}
        backLabel={m.property_back_to_list()}
      />
    ),
  },
)

function ChangesRoute() {
  const { first } = Route.useLoaderData()
  const { propertyId } = Route.useParams()
  const router = useRouter()
  return (
    <ChangeHistoryPage
      propertyId={propertyId}
      first={first}
      onBack={() => {
        void router.navigate({
          to: '/properties/$propertyId',
          params: { propertyId },
        })
      }}
    />
  )
}
