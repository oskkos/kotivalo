// Setting a tenancy's rent account (openspec: rent-invoices, "Setting a
// tenancy's rent account"): the IBAN and the holder's name, starting from the
// tenancy's own account or the flat's latest one.
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useForm } from '@tanstack/react-form'
import { useState } from 'react'
import { ReasonAlert } from '#/components/ReasonAlert'
import { TextField } from '#/components/form/TextField'
import { clientLog } from '#/lib/client-log'
import { failureReason } from '#/lib/network-error'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { setRentAccount } from './functions'
import { groupIban } from './iban'
import { typedAccountHolder, typedIban } from './schemas'

const IBAN_REASONS: readonly string[] = ['iban_invalid']
const HOLDER_REASONS: readonly string[] = [
  'account_holder_required',
  'text_too_long',
]

interface Props {
  propertyId: string
  tenancyId: string
  open: boolean
  /** The account to start from, and whether it is from the flat's other tenancy. */
  start: { iban: string; holder: string; borrowed: boolean } | null
  onClose: () => void
  onDone: () => Promise<void>
}

export function RentAccountDialog(props: Props) {
  const [alert, setAlert] = useState<AlertReason>()
  const [ibanReason, setIbanReason] = useState<FieldReason>()
  const [holderReason, setHolderReason] = useState<FieldReason>()

  const form = useForm({
    defaultValues: {
      iban: props.start ? groupIban(props.start.iban) : '',
      holder: props.start?.holder ?? '',
    },
    onSubmit: async ({ value }) => {
      setAlert(undefined)
      setIbanReason(undefined)
      setHolderReason(undefined)
      try {
        const result = await setRentAccount({
          data: {
            propertyId: props.propertyId,
            tenancyId: props.tenancyId,
            iban: value.iban,
            holder: value.holder,
          },
        })
        if (result.ok) {
          await props.onDone()
        } else if (IBAN_REASONS.includes(result.reason)) {
          setIbanReason(result.reason as FieldReason)
        } else if (HOLDER_REASONS.includes(result.reason)) {
          setHolderReason(result.reason as FieldReason)
        } else {
          setAlert(result.reason as AlertReason)
        }
      } catch (error) {
        clientLog.error('rent_invoice.account_save_failed', {}, error)
        setAlert(failureReason(error))
      }
    },
  })

  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      aria-labelledby="rent-account-dialog-title"
      fullWidth
    >
      <Stack
        component="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          void form.handleSubmit()
        }}
      >
        <DialogTitle
          id="rent-account-dialog-title"
          sx={{ fontSize: 20, fontWeight: 900, lineHeight: 1.3, pb: 0.5 }}
        >
          {m.rent_account_title()}
        </DialogTitle>
        <DialogContent>
          <Stack sx={{ gap: 2, pt: 0.5 }}>
            <Typography variant="body2" color="text.secondary">
              {m.rent_account_text()}
            </Typography>
            {props.start?.borrowed ? (
              <Typography variant="body2" color="text.secondary">
                {m.rent_account_prefill()}
              </Typography>
            ) : null}
            <form.Field
              name="iban"
              validators={{ onChange: typedIban }}
              listeners={{
                onChange: () => {
                  setIbanReason(undefined)
                },
              }}
            >
              {(field) => (
                <TextField
                  field={field}
                  reason={ibanReason}
                  label={m.rent_account_iban()}
                  slotProps={{ htmlInput: { autoCapitalize: 'characters' } }}
                />
              )}
            </form.Field>
            <Typography variant="body2" color="text.secondary">
              {m.rent_account_iban_hint()}
            </Typography>
            <form.Field
              name="holder"
              validators={{ onChange: typedAccountHolder }}
              listeners={{
                onChange: () => {
                  setHolderReason(undefined)
                },
              }}
            >
              {(field) => (
                <TextField
                  field={field}
                  reason={holderReason}
                  label={m.rent_account_holder()}
                />
              )}
            </form.Field>
            <Typography variant="body2" color="text.secondary">
              {m.rent_account_reference_note()}
            </Typography>
            {alert === undefined ? null : <ReasonAlert reason={alert} />}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button variant="outlined" onClick={props.onClose}>
            {m.amounts_dialog_cancel()}
          </Button>
          <form.Subscribe selector={(s) => s.isSubmitting}>
            {(submitting) => (
              <Button type="submit" disabled={submitting}>
                {m.rent_account_save()}
              </Button>
            )}
          </form.Subscribe>
        </DialogActions>
      </Stack>
    </Dialog>
  )
}
