import { createFileRoute, useRouter } from '@tanstack/react-router'
import { z } from 'zod'
import { BottomNav } from '#/components/BottomNav'
import { getYearSummary } from '#/features/year-summary/functions'
import { urlPerson, urlYear } from '#/features/year-summary/schemas'
import { personParam } from '#/features/year-summary/holder'
import { YearSummaryPage } from '#/features/year-summary/YearSummaryPage'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute('/_authed/year-summary/')({
  validateSearch: z.object({ year: urlYear, person: urlPerson }),
  loaderDeps: ({ search }) => ({ year: search.year, person: search.person }),
  loader: ({ deps }) =>
    getYearSummary({ data: { year: deps.year, person: deps.person } }),
  head: () => ({ meta: [{ title: m.year_summary_page_title() }] }),
  component: YearSummaryRoute,
})

function YearSummaryRoute() {
  const view = Route.useLoaderData()
  const router = useRouter()
  return (
    <YearSummaryPage
      view={view}
      onYear={(year) => {
        void router.navigate({
          to: '/year-summary',
          search: { year, person: personParam(view.holder) },
        })
      }}
      onPerson={(person) => {
        void router.navigate({
          to: '/year-summary',
          search: { year: view.year, person },
        })
      }}
      onFlat={(propertyId) => {
        void router.navigate({
          to: '/year-summary/$propertyId',
          params: { propertyId },
          search: { year: view.year, person: personParam(view.holder) },
        })
      }}
      bottomNav={<BottomNav current="year-summary" />}
    />
  )
}
