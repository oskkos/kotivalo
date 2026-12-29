// The notice at the top of the Tenancy page after saving a new tenant whose
// lease wasn't stored (openspec: documents, "Attaching the lease on the new
// tenant form").
import Alert from '@mui/material/Alert'
import AlertTitle from '@mui/material/AlertTitle'
import { reasonText, type Reason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'

export function LeaseNotSavedAlert({ reason }: { reason: Reason }) {
  return (
    <Alert severity="warning">
      <AlertTitle>{m.tenancy_lease_not_saved_title()}</AlertTitle>
      {m.tenancy_lease_not_saved()} {reasonText(reason).text}
    </Alert>
  )
}
