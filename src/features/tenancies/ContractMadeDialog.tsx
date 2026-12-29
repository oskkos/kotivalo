// Marking a tenancy's contract made (openspec: tenancies, "Marking a tenancy's
// contract made"): the day it was made, today by default, and optionally the
// signed lease, stored after the mark as on the new tenant form.
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Stack from '@mui/material/Stack'
import { useForm, useSelector } from '@tanstack/react-form'
import { useState } from 'react'
import { ReasonAlert } from '#/components/ReasonAlert'
import { FileField } from '#/components/form/FileField'
import { TextField } from '#/components/form/TextField'
import { typedDate } from '#/features/ownership/schemas'
import { clientLog } from '#/lib/client-log'
import type { IsoDate } from '#/lib/dates'
import { formatDate } from '#/lib/format'
import { failureReason } from '#/lib/network-error'
import {
  isReason,
  type AlertReason,
  type FieldReason,
  type Reason,
} from '#/lib/reasons'
import { ImageProblem, prepareUpload } from '#/lib/resize-image'
import { m } from '#/paraglide/messages.js'
import { markContractMade } from './functions'
import { storeLease } from './store-lease'
import type { Tenancy } from './tenancy.repository.server'
import { tenantNames } from '#/lib/tenant-names'

const DATE_REASONS: readonly string[] = [
  'date_invalid',
  'tenancy_contract_made_in_future',
]

interface Props {
  propertyId: string
  tenancy: Pick<Tenancy, 'id' | 'tenants'>
  today: IsoDate
  open: boolean
  onClose: () => void
  /** The contract is marked; why its lease wasn't stored, if it wasn't. */
  onDone: (leaseNotSaved?: Reason) => Promise<void>
}

export function ContractMadeDialog(props: Props) {
  const [alert, setAlert] = useState<AlertReason>()
  const [dateReason, setDateReason] = useState<FieldReason>()
  const [fileReason, setFileReason] = useState<FieldReason>()
  const [lease, setLease] = useState<File>()

  const form = useForm({
    defaultValues: { contractMade: formatDate(props.today) },
    onSubmit: async ({ value }) => {
      setAlert(undefined)
      setDateReason(undefined)
      setFileReason(undefined)
      try {
        // The lease is prepared first: a file that can't be used stops the
        // mark before anything is stored.
        const prepared = lease ? await prepareUpload(lease) : undefined
        const result = await markContractMade({
          data: {
            propertyId: props.propertyId,
            tenancyId: props.tenancy.id,
            contractMade: value.contractMade,
          },
        })
        if (!result.ok) {
          if (DATE_REASONS.includes(result.reason)) {
            setDateReason(result.reason as FieldReason)
          } else {
            setAlert(result.reason as AlertReason)
          }
          return
        }
        const failed = prepared
          ? await storeLease({
              propertyId: props.propertyId,
              file: prepared,
              tenancyId: props.tenancy.id,
              tenantName: tenantNames(props.tenancy.tenants),
              date: value.contractMade,
            })
          : undefined
        await props.onDone(
          failed === undefined || isReason(failed) ? failed : 'unexpected',
        )
      } catch (error) {
        if (error instanceof ImageProblem) {
          setFileReason(`document_${error.problem}`)
          return
        }
        clientLog.error('tenancy.contract_mark_failed', {}, error)
        setAlert(failureReason(error))
      }
    },
  })
  const submitting = useSelector(form.store, (s) => s.isSubmitting)

  return (
    <Dialog
      open={props.open}
      onClose={submitting ? undefined : props.onClose}
      aria-labelledby="contract-made-dialog-title"
      fullWidth
    >
      <Stack
        component="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          void form.handleSubmit()
        }}
        // The dialog scrolls inside the form, so its buttons stay in view.
        sx={{ minHeight: 0 }}
      >
        <DialogTitle
          id="contract-made-dialog-title"
          sx={{ fontSize: 20, fontWeight: 900, lineHeight: 1.3, pb: 0.5 }}
        >
          {m.tenancy_contract_mark()}
        </DialogTitle>
        <DialogContent>
          <Stack sx={{ gap: 2, pt: 0.5 }}>
            <form.Field
              name="contractMade"
              validators={{ onChange: typedDate }}
              listeners={{
                onChange: () => {
                  setDateReason(undefined)
                },
              }}
            >
              {(field) => (
                <TextField
                  field={field}
                  reason={dateReason}
                  label={m.tenancy_contract_made()}
                  placeholder={m.date_placeholder()}
                />
              )}
            </form.Field>
            <Alert severity="warning">{m.documents_lease_warning()}</Alert>
            <FileField
              title={m.documents_file()}
              file={lease}
              reason={fileReason}
              submitting={submitting}
              onChoose={(chosen) => {
                setLease(chosen)
                setFileReason(undefined)
              }}
              onRemove={() => {
                setLease(undefined)
                setFileReason(undefined)
              }}
              labels={{
                attach: m.documents_attach(),
                hint: m.documents_attach_hint(),
                saving: m.documents_saving(),
                remove: m.documents_remove_file(),
                replace: m.documents_attach(),
              }}
            />
            {alert === undefined ? null : <ReasonAlert reason={alert} />}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button
            variant="outlined"
            onClick={props.onClose}
            disabled={submitting}
          >
            {m.amounts_dialog_cancel()}
          </Button>
          <Button type="submit" disabled={submitting}>
            {m.tenancy_contract_mark_save()}
          </Button>
        </DialogActions>
      </Stack>
    </Dialog>
  )
}
