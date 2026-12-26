// The frame of a flat's pages: from 1200 px a menu of them beside the page
// (openspec: navigation, "A flat's pages in a menu on wide screens"). It
// needs no data, so it has no loader. A page that isn't found has no menu.
import { Outlet, createFileRoute, useMatches } from '@tanstack/react-router'
import { FlatFrame } from '#/features/properties/FlatFrame'
import { menuPlace } from '#/features/properties/flat-pages'

export const Route = createFileRoute('/_authed/properties/$propertyId')({
  component: FlatLayout,
})

function FlatLayout() {
  const { propertyId } = Route.useParams()
  const place = useMatches({
    select: (matches) =>
      matches.some((match) => match.status === 'notFound')
        ? undefined
        : menuPlace(matches.at(-1)?.routeId ?? ''),
  })
  return (
    <FlatFrame propertyId={propertyId} place={place}>
      <Outlet />
    </FlatFrame>
  )
}
