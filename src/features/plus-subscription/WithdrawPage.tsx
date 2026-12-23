// /plus/withdraw: withdrawing from the purchase (openspec: plus-subscription,
// "Withdrawing from the purchase"): what was bought, what happens, and one
// confirming button. After it, the page says what was done.
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useForm } from '@tanstack/react-form'
import { useState } from 'react'
import { Page } from '#/components/Page'
import { ReasonAlert } from '#/components/ReasonAlert'
import { TextField } from '#/components/form/TextField'
import {
  displayNameInput,
  displayNameSchema,
} from '#/features/authentication/schemas'
import { clientLog } from '#/lib/client-log'
import { formatDate, formatMoney } from '#/lib/format'
import { failureReason } from '#/lib/network-error'
import type { AlertReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import { withdrawOwnPurchase } from './functions'
import { plusPriceText } from './price-text'
import { SubscriptionHeader } from './SubscriptionHeader'
import type { SubscriptionView } from './subscription.server'

export function WithdrawPage(props: {
  subscription: SubscriptionView
  name: string
  email: string
  /** To the account page, before or after withdrawing. */
  onBack: () => void
}) {
  const { subscription, email, onBack } = props
  const [alert, setAlert] = useState<AlertReason>()
  const [done, setDone] = useState<{ refunded: boolean }>()
  const form = useForm({
    defaultValues: { name: props.name },
    validators: { onChange: displayNameInput },
    onSubmit: async ({ value }) => {
      setAlert(undefined)
      try {
        const result = await withdrawOwnPurchase({
          data: { name: displayNameSchema.parse(value.name) },
        })
        if (result.ok) {
          setDone({ refunded: result.refunded })
        } else {
          setAlert(result.reason)
        }
      } catch (error) {
        clientLog.error('plus.withdrawal_failed', {}, error)
        setAlert(failureReason(error))
      }
    },
  })
  const amount = formatMoney(subscription.amount)

  return (
    <Page width="form">
      <SubscriptionHeader
        title={m.plus_withdraw()}
        back={m.account_delete_back()}
        onBack={onBack}
      />
      {done === undefined ? (
        <Stack component="main" sx={{ gap: 2, px: 2.5, pt: 1.25, pb: 4 }}>
          <Stack
            sx={{
              gap: 0.5,
              bgcolor: 'background.paper',
              border: `1px solid ${roles.line.card}`,
              borderRadius: `${String(radii.card)}px`,
              p: 2,
            }}
          >
            <Typography sx={{ fontWeight: 900 }}>Kotivalo Plus</Typography>
            <Typography>
              {plusPriceText(subscription.amount, subscription.interval)}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {m.plus_withdraw_bought({
                date: formatDate(subscription.startedOn),
              })}
            </Typography>
          </Stack>
          <Typography>{m.plus_withdraw_refund({ amount })}</Typography>
          <Typography>{m.plus_withdraw_flats()}</Typography>
          <Stack
            component="form"
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              void form.handleSubmit()
            }}
            sx={{ gap: 1.75 }}
          >
            <form.Field name="name">
              {(field) => (
                <TextField
                  field={field}
                  label={m.plus_withdraw_name()}
                  autoComplete="name"
                  fullWidth
                />
              )}
            </form.Field>
            <Typography variant="body2" color="text.secondary">
              {m.plus_withdraw_email({ email })}
            </Typography>
            {alert === undefined ? null : <ReasonAlert reason={alert} />}
            <form.Subscribe selector={(s) => s.isSubmitting}>
              {(submitting) => (
                <>
                  <Button
                    type="submit"
                    size="large"
                    loading={submitting}
                    loadingPosition="start"
                    sx={{ minHeight: 56, fontSize: 17 }}
                  >
                    {m.plus_withdraw_confirm()}
                  </Button>
                  <Button variant="text" disabled={submitting} onClick={onBack}>
                    {m.plus_withdraw_back()}
                  </Button>
                </>
              )}
            </form.Subscribe>
          </Stack>
        </Stack>
      ) : (
        <Stack component="main" sx={{ gap: 2, px: 2.5, pt: 1.25, pb: 4 }}>
          <Stack role="status" sx={{ gap: 2 }}>
            <Typography variant="h2">{m.plus_withdraw_done_title()}</Typography>
            <Typography>
              {done.refunded
                ? m.plus_withdraw_done_refunded({ amount })
                : m.plus_withdraw_done_follows({ amount })}
            </Typography>
            <Typography>{m.plus_withdraw_email({ email })}</Typography>
          </Stack>
          <Button onClick={onBack} sx={{ alignSelf: 'flex-start' }}>
            {m.account_delete_back()}
          </Button>
        </Stack>
      )}
    </Page>
  )
}
