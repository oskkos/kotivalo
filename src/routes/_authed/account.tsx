import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { BottomNav } from '#/components/BottomNav'
import { NavigationNotice } from '#/components/NavigationNotice'
import { ReasonAlert } from '#/components/ReasonAlert'
import { AccountPage } from '#/features/account/AccountPage'
import { signOut } from '#/features/authentication/functions'
import { getPlanStatus } from '#/features/plus/functions'
import { getReminderSettings } from '#/features/reminders/functions'
import { currentSubscription, unsubscribe } from '#/lib/push'
import { BuyPlusLink } from '#/features/plus-subscription/BuyPlusLink'
import {
  getOwnSubscription,
  refreshOwnSubscription,
} from '#/features/plus-subscription/functions'
import { SubscriptionPanel } from '#/features/plus-subscription/SubscriptionPanel'
import { useReturnFromProvider } from '#/features/plus-subscription/use-provider-page'
import { PlusCard } from '#/features/plus/PlusCard'
import { WhatsNewRow } from '#/features/whats-new/WhatsNewRow'
import { redirectToAccountInDemo } from '../-demo-entry'
import { m } from '#/paraglide/messages.js'
import { useApplyColorScheme } from '#/theme/use-color-scheme-choice'

export const Route = createFileRoute('/_authed/account')({
  // The way back from the payment provider's management page: read the state
  // again, then the page without the parameter. When the state can't be read,
  // the parameter stays, so that reloading the page tries again.
  validateSearch: (search): { subscription?: 'updated' } =>
    search.subscription === 'updated' ? { subscription: 'updated' } : {},
  loaderDeps: ({ search }) => ({ updated: search.subscription === 'updated' }),
  loader: async ({ deps }) => {
    if (deps.updated) {
      await redirectToAccountInDemo()
      if ((await refreshOwnSubscription()).ok) {
        throw redirect({ to: '/account', replace: true })
      }
    }
    const [planStatus, reminders, subscription] = await Promise.all([
      getPlanStatus(),
      getReminderSettings(),
      getOwnSubscription(),
    ])
    return { planStatus, reminders, subscription, unread: deps.updated }
  },
  head: () => ({ meta: [{ title: m.account_page_title() }] }),
  component: AccountRoute,
})

function AccountRoute() {
  const { user } = Route.useRouteContext()
  const { planStatus, reminders, subscription, unread } = Route.useLoaderData()
  const router = useRouter()
  const applyColorScheme = useApplyColorScheme()
  // The browser's back button brings no parameter: read the state all the same.
  useReturnFromProvider(() => {
    void router.navigate({
      to: '/account',
      search: { subscription: 'updated' },
      replace: true,
    })
  })
  return (
    <>
      <NavigationNotice />
      <AccountPage
        name={user.name}
        email={user.email}
        locale={user.locale}
        colorScheme={user.colorScheme}
        bottomNav={<BottomNav current="account" />}
        whatsNewRow={<WhatsNewRow />}
        plusCard={
          <PlusCard status={planStatus}>
            {unread ? <ReasonAlert reason="subscription_unread" /> : null}
            {subscription.forSale && !subscription.hasPlus ? (
              <BuyPlusLink />
            ) : null}
            {subscription.subscription ? (
              <SubscriptionPanel subscription={subscription.subscription} />
            ) : null}
          </PlusCard>
        }
        reminderEmails={reminders.reminderEmails}
        hasCoveredFlat={reminders.hasCoveredFlat}
        pushPublicKey={reminders.pushPublicKey}
        onChangeEmail={() => {
          void router.navigate({ to: '/account/email' })
        }}
        onDeleteAccount={() => {
          void router.navigate({ to: '/account/delete' })
        }}
        onSignOut={() => {
          void signOutDevice().then(() => {
            window.location.assign('/sign-in')
          })
        }}
        // The server stored the language and set the cookie, so a reload
        // renders the page in it. Not Paraglide's setLocale(): it reads the
        // already-changed cookie as the current language and skips the reload.
        onNameSaved={() => router.invalidate()}
        onLanguageChanged={() => {
          window.location.reload()
        }}
        // Stored and in the cookie already: switch the open page, then reload
        // the signed-in user so the layout keeps the new appearance.
        onColorSchemeChanged={(scheme) => {
          applyColorScheme(scheme)
          void router.invalidate()
        }}
      />
    </>
  )
}

/**
 * Signs out, turning off this browser's push reminders first in the same
 * request, then unsubscribing the browser, so a shared device gets no more
 * notifications for this account.
 */
async function signOutDevice(): Promise<void> {
  const subscription = await currentSubscription().catch(() => undefined)
  await signOut({
    data:
      subscription === undefined ? {} : { pushEndpoint: subscription.endpoint },
  })
  await unsubscribe().catch(() => undefined)
}
