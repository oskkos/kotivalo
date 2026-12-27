// The frame of a flat's pages: from 1200 px a menu of them beside the page
// (openspec: navigation, "A flat's pages in a menu on wide screens"). It
// needs no data, so it has no loader; under the menu it shows the actions of
// the details page from what that page loaded (openspec: properties, "The
// flat's actions beside its details on wide screens"). A page that isn't
// found has no menu.
import {
  Outlet,
  createFileRoute,
  useMatch,
  useMatches,
  useRouter,
} from '@tanstack/react-router'
import { FlatActionsUnderMenu } from '#/features/properties/FlatActionsPanel'
import { FlatFrame } from '#/features/properties/FlatFrame'
import { menuPlace } from '#/features/properties/flat-pages'

export const Route = createFileRoute('/_authed/properties/$propertyId')({
  component: FlatLayout,
})

function FlatLayout() {
  const { propertyId } = Route.useParams()
  const router = useRouter()
  const place = useMatches({
    select: (matches) =>
      matches.some((match) => match.status === 'notFound')
        ? undefined
        : menuPlace(matches.at(-1)?.routeId ?? ''),
  })
  const details = useMatch({
    from: '/_authed/properties/$propertyId/',
    shouldThrow: false,
    select: (match) => match.loaderData,
  })
  return (
    <FlatFrame
      propertyId={propertyId}
      place={place}
      belowMenu={
        details ? (
          <FlatActionsUnderMenu
            key={propertyId}
            view={details}
            onChanged={() => router.invalidate()}
          />
        ) : null
      }
    >
      <Outlet />
    </FlatFrame>
  )
}
