import {
  createFileRoute,
  notFound,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { NotFoundView } from '#/components/NotFoundView'
import { getNewTenancyOptions } from '#/features/tenancies/functions'
import { TenancyForm } from '#/features/tenancies/TenancyForm'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/tenancy/new',
)({
  loader: async ({ params }) => {
    const options = await getNewTenancyOptions({
      data: { propertyId: params.propertyId },
    })
    if (!options.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    if (!options.canRecord) {
      throw redirect({
        to: '/properties/$propertyId/tenancy',
        params: { propertyId: params.propertyId },
      })
    }
    return options
  },
  head: () => ({ meta: [{ title: m.tenancy_form_page_title() }] }),
  component: NewTenancyRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_property_not_found_title()}
      text={m.reason_property_not_found()}
      backLabel={m.property_back_to_list()}
    />
  ),
})

/**
 * The history state the Tenancy page reads once (`useArrival`): the tenant was
 * added, and why the lease attached on the form wasn't stored, if it wasn't.
 */
const tenantAdded = (leaseNotSaved?: string): Record<string, unknown> => ({
  tenantAdded: true,
  ...(leaseNotSaved === undefined ? {} : { leaseNotSaved }),
})

function NewTenancyRoute() {
  const options = Route.useLoaderData()
  const { propertyId } = Route.useParams()
  const router = useRouter()
  const toPage = (saved = false, leaseNotSaved?: string) =>
    router.navigate({
      to: '/properties/$propertyId/tenancy',
      params: { propertyId },
      // Read once by the Tenancy page, for the pointer to the charges and
      // the notice of a lease that wasn't stored.
      state: saved ? tenantAdded(leaseNotSaved) : undefined,
    })
  return (
    <TenancyForm
      propertyId={propertyId}
      address={options.property.streetAddress}
      tenancies={options.tenancies}
      today={options.today}
      onSaved={async (leaseNotSaved) => {
        await router.invalidate()
        await toPage(true, leaseNotSaved)
      }}
      onClose={() => {
        void toPage()
      }}
    />
  )
}
