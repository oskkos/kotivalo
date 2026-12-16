import { createFileRoute, useRouter } from '@tanstack/react-router'
import { BottomNav } from '#/components/BottomNav'
import { getStatistics } from '#/features/statistics/functions'
import { statisticsSearch } from '#/features/statistics/schemas'
import { StatisticsPage } from '#/features/statistics/StatisticsPage'
import { personParam } from '#/features/year-summary/holder'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute('/_authed/statistics')({
  validateSearch: statisticsSearch,
  // Only the person is fetched: the flat and the view are chosen from the
  // months the page already has, so changing them is no request. Coming back
  // to the page (after a new entry) loads it again.
  loaderDeps: ({ search }) => ({ person: search.person }),
  shouldReload: ({ cause }) => cause !== 'stay',
  loader: ({ deps }) => getStatistics({ data: { person: deps.person } }),
  head: () => ({ meta: [{ title: m.statistics_title() }] }),
  component: StatisticsRoute,
})

function StatisticsRoute() {
  const view = Route.useLoaderData()
  const search = Route.useSearch()
  const router = useRouter()
  const go = (next: {
    person?: string | undefined
    flat?: string | undefined
    view?: 'year' | undefined
  }) =>
    router.navigate({
      to: '/statistics',
      search: {
        person: personParam(view.holder),
        flat: search.flat,
        view: search.view,
        ...next,
      },
    })
  return (
    <StatisticsPage
      view={view}
      flat={search.flat}
      mode={search.view === 'year' ? 'year' : 'month'}
      onPerson={(person) => {
        void go({ person })
      }}
      onFlat={(flat) => {
        void go({ flat })
      }}
      bottomNav={<BottomNav current="statistics" />}
      onMode={(mode) => {
        void go({ view: mode === 'year' ? 'year' : undefined })
      }}
    />
  )
}
