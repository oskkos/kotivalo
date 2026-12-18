import { BottomNav } from '#/components/BottomNav'
import { NavigationNotice } from '#/components/NavigationNotice'
import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { SignedInFrame } from '#/components/SignedInFrame'
import { getSignedInUser } from '#/features/authentication/functions'
import { signedInContext } from '#/features/authentication/signed-in-context'
import { listProperties } from '#/features/properties/functions'
import { listCurrentOwners } from '#/features/ownership/functions'
import type { CardOwner } from '#/features/properties/ownership-line'
import { ChooseActiveFlatCard } from '#/features/plus/ChooseActiveFlatCard'
import { getPlanStanding } from '#/features/plus/functions'
import { PlanChip } from '#/features/plus/PlanChip'
import { InstallCard } from '#/features/install/InstallCard'
import { PropertyList } from '#/features/properties/PropertyList'
import { CardRentChip } from '#/features/rent-payments/CardRentChip'
import { listRentThisMonth } from '#/features/rent-payments/functions'
import { RentSummary } from '#/features/rent-payments/RentSummary'
import { rentThisMonth } from '#/features/rent-payments/status'
import { listMyInvitations } from '#/features/sharing/functions'
import { InvitationCards } from '#/features/sharing/InvitationCards'
import { FlatStatusChip } from '#/features/tenancies/FlatStatusChip'
import { listTenancyStatuses } from '#/features/tenancies/functions'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute('/')({
  // Read the session once; a visitor is still sent to /sign-in until the
  // front page is turned on.
  beforeLoad: async ({ location }) => {
    const user = await getSignedInUser()
    if (!user) {
      throw redirect({ to: '/sign-in' })
    }
    return signedInContext(user, location)
  },
  loader: async () => {
    const [lists, invitations, shares, statuses, rent, plan] =
      await Promise.all([
        listProperties(),
        listMyInvitations(),
        listCurrentOwners(),
        listTenancyStatuses(),
        listRentThisMonth(),
        getPlanStanding(),
      ])
    const owners: Record<string, CardOwner[]> = {}
    for (const { propertyId, ...owner } of shares) {
      ;(owners[propertyId] ??= []).push(owner)
    }
    return { lists, invitations, owners, statuses, rent, plan }
  },
  head: () => ({ meta: [{ title: m.properties_page_title() }] }),
  component: HomeRoute,
})

function HomeRoute() {
  const { lists, invitations, owners, statuses, rent, plan } =
    Route.useLoaderData()
  const choices = plan.mustChoose
    ? lists.properties
        .filter((flat) => plan.flats[flat.id] === 'readOnly')
        .map(({ id, streetAddress }) => ({ id, streetAddress }))
    : []
  const router = useRouter()
  const { user } = Route.useRouteContext()
  // Computed in the browser from raw data and the server's today, as on the
  // flat details page.
  const thisMonth = rentThisMonth(rent.flats, rent.today)
  return (
    <SignedInFrame colorScheme={user.colorScheme}>
      <NavigationNotice />
      <PropertyList
        properties={lists.properties}
        archived={lists.archived}
        owners={owners}
        statuses={Object.fromEntries(
          Object.entries(statuses).map(([id, status]) => [
            id,
            <FlatStatusChip key={id} status={status} />,
          ]),
        )}
        rentStatuses={Object.fromEntries(
          Object.entries(thisMonth.rows).map(([id, row]) => [
            id,
            row ? <CardRentChip key={id} row={row} /> : null,
          ]),
        )}
        summary={
          thisMonth.hasRent ? (
            <RentSummary
              month={rent.today.slice(0, 7)}
              received={thisMonth.received}
              expected={thisMonth.expected}
              late={thisMonth.late}
            />
          ) : null
        }
        planChips={Object.fromEntries(
          lists.properties.map((flat) => [
            flat.id,
            <PlanChip
              key={flat.id}
              standing={plan.flats[flat.id]}
              covered={plan.covered.includes(flat.id)}
              hasPlus={plan.hasPlus}
            />,
          ]),
        )}
        bottomNav={<BottomNav current="flats" />}
        install={<InstallCard />}
        notices={
          <>
            {choices.length > 0 ? (
              <ChooseActiveFlatCard flats={choices} />
            ) : null}
            <InvitationCards
              invitations={invitations}
              onAnswered={() => router.invalidate()}
            />
          </>
        }
      />
    </SignedInFrame>
  )
}
