// The paid subscription on the account page's Kotivalo Plus card, on its plum
// surface (openspec: plus-subscription, "Managing the subscription"): the
// price, when it renews or ends or that the payment failed, and the way to
// the provider's own page.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import MuiLink from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Link } from '@tanstack/react-router'
import { ReasonAlert } from '#/components/ReasonAlert'
import { formatDate } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { openSubscriptionEnding, openSubscriptionManagement } from './functions'
import { plusPriceText } from './price-text'
import type { PageResult, SubscriptionView } from './subscription.server'
import { rememberLeaving, useProviderPage } from './use-provider-page'

/** The links under the button, on the card's plum surface. */
const linkStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  alignSelf: 'flex-start',
  minHeight: 44,
  fontWeight: 800,
} as const

/** Opens a page where the subscription may change. */
async function leaveFor(open: () => Promise<PageResult>): Promise<PageResult> {
  const result = await open()
  if (result.ok) {
    rememberLeaving()
  }
  return result
}

function statusText(subscription: SubscriptionView): string {
  if (subscription.paymentFailed) {
    return m.plus_card_payment_failed()
  }
  return subscription.endsOn === null
    ? m.plus_card_renews({ date: formatDate(subscription.renewsOn) })
    : m.plus_card_ends({ date: formatDate(subscription.endsOn) })
}

export function SubscriptionPanel(props: { subscription: SubscriptionView }) {
  const { subscription } = props
  const managing = useProviderPage(() =>
    leaveFor(() => openSubscriptionManagement()),
  )
  const ending = useProviderPage(() => leaveFor(() => openSubscriptionEnding()))
  const alert = managing.alert ?? ending.alert
  return (
    <Stack sx={{ gap: 0.75, mt: 1 }}>
      <Typography sx={{ fontSize: 18, fontWeight: 900 }}>
        {plusPriceText(subscription.amount, subscription.interval)}
      </Typography>
      <Typography variant="body2" sx={{ fontWeight: 800 }}>
        {statusText(subscription)}
      </Typography>
      {alert === undefined ? null : <ReasonAlert reason={alert} />}
      <Box sx={{ mt: 0.5 }}>
        <Button
          color="accent"
          loading={managing.busy}
          disabled={ending.busy}
          loadingPosition="start"
          onClick={() => {
            void managing.go()
          }}
        >
          {m.plus_manage()}
        </Button>
      </Box>
      {subscription.endsOn === null ? (
        <MuiLink
          component="button"
          type="button"
          color="inherit"
          disabled={managing.busy || ending.busy}
          onClick={() => {
            void ending.go()
          }}
          sx={linkStyle}
        >
          {m.plus_end()}
        </MuiLink>
      ) : null}
      {subscription.canWithdraw ? (
        <MuiLink
          component={Link}
          to="/plus/withdraw"
          color="inherit"
          sx={linkStyle}
        >
          {m.plus_withdraw()}
        </MuiLink>
      ) : null}
    </Stack>
  )
}
