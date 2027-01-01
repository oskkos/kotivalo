import { BottomNav } from '#/components/BottomNav'
import { NavigationNotice } from '#/components/NavigationNotice'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { FrontPage } from '#/features/front-page/FrontPage'
import { requestOrigin } from '#/lib/request-origin'
import { SignedInFrame } from '#/components/SignedInFrame'
import { getSignedInUser } from '#/features/authentication/functions'
import { redirectToRolePageInDemo } from './-demo-entry'
import { signedInContext } from '#/features/authentication/signed-in-context'
import { AttentionCard } from '#/features/attention/AttentionCard'
import { AttentionRow } from '#/features/attention/AttentionRow'
import { getAttention } from '#/features/attention/functions'
import { listProperties } from '#/features/properties/functions'
import { listCurrentOwners } from '#/features/ownership/functions'
import type { CardOwner } from '#/features/properties/ownership-line'
import { ChooseActiveFlatCard } from '#/features/plus/ChooseActiveFlatCard'
import { getPlanStanding } from '#/features/plus/functions'
import { PlanChip } from '#/features/plus/PlanChip'
import { isPlusForSale } from '#/features/plus-subscription/functions'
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

type FlatsListData = Awaited<ReturnType<typeof loadFlatsList>>

async function loadFlatsList() {
  const [lists, invitations, shares, statuses, rent, plan, attention] =
    await Promise.all([
      listProperties(),
      listMyInvitations(),
      listCurrentOwners(),
      listTenancyStatuses(),
      listRentThisMonth(),
      getPlanStanding(),
      getAttention(),
    ])
  const owners: Record<string, CardOwner[]> = {}
  for (const { propertyId, ...owner } of shares) {
    ;(owners[propertyId] ??= []).push(owner)
  }
  return { lists, invitations, owners, statuses, rent, plan, attention }
}

export const Route = createFileRoute('/')({
  // The server reads the session once and renders the front page for a
  // visitor or the flats list for a signed-in user, so neither flashes
  // (spec: "The flats list stays at the root address for signed-in users").
  beforeLoad: async ({ location }) => {
    const user = await getSignedInUser()
    if (!user) {
      await redirectToRolePageInDemo()
      return { user: null }
    }
    return signedInContext(user, location)
  },
  loader: async ({ context }) =>
    context.user
      ? { flats: await loadFlatsList(), plusForSale: false }
      : { flats: null, plusForSale: await isPlusForSale() },
  head: ({ match }) =>
    match.context.user
      ? { meta: [{ title: m.properties_page_title() }] }
      : frontPageHead(),
  component: HomeRoute,
})

// Indexable, unlike every other page but /privacy and /terms (spec: "The
// public pages for search engines").
function frontPageHead() {
  const origin = requestOrigin()
  const title = m.front_page_title()
  const description = m.front_page_description()
  return {
    meta: [
      { title },
      { name: 'description', content: description },
      { name: 'robots', content: 'index, follow' },
      { property: 'og:type', content: 'website' },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:url', content: `${origin}/` },
      { property: 'og:image', content: `${origin}/og-image.png` },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
    ],
    links: [{ rel: 'canonical', href: `${origin}/` }],
  }
}

function HomeRoute() {
  const { flats, plusForSale } = Route.useLoaderData()
  const { user } = Route.useRouteContext()
  if (!flats || !user) {
    return <FrontPage plusForSale={plusForSale} />
  }
  return (
    <SignedInFrame colorScheme={user.colorScheme} hasNews={user.hasNews}>
      <FlatsList data={flats} />
    </SignedInFrame>
  )
}

function FlatsList({
  data: { lists, invitations, owners, statuses, rent, plan, attention },
}: {
  data: FlatsListData
}) {
  const choices = plan.mustChoose
    ? lists.properties
        .filter((flat) => plan.flats[flat.id] === 'readOnly')
        .map(({ id, streetAddress }) => ({ id, streetAddress }))
    : []
  const router = useRouter()
  // Computed in the browser from raw data and the server's today, as on the
  // flat details page.
  const thisMonth = rentThisMonth(rent.flats, rent.today)
  return (
    <>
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
        attention={
          attention.items.length > 0
            ? {
                card: <AttentionCard items={attention.items} />,
                row: <AttentionRow items={attention.items} />,
              }
            : undefined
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
    </>
  )
}
