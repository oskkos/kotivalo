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
import { openSubscriptionManagement } from './functions'
import { plusPriceText } from './price-text'
import type { SubscriptionView } from './subscription.server'
import { useProviderPage } from './use-provider-page'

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
  const { busy, alert, go } = useProviderPage(() =>
    openSubscriptionManagement(),
  )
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
          loading={busy}
          loadingPosition="start"
          onClick={() => {
            void go()
          }}
        >
          {m.plus_manage()}
        </Button>
      </Box>
      {subscription.canWithdraw ? (
        <MuiLink
          component={Link}
          to="/plus/withdraw"
          color="inherit"
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            alignSelf: 'flex-start',
            minHeight: 44,
            fontWeight: 800,
          }}
        >
          {m.plus_withdraw()}
        </MuiLink>
      ) : null}
    </Stack>
  )
}
