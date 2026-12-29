// The notice at the top of a tenancy's page after saving a new tenant, or
// marking a contract made, whose lease wasn't stored (openspec: documents,
// "Attaching the lease on the new tenant form"; tenancies, "Marking a
// tenancy's contract made").
import Alert from '@mui/material/Alert'
import AlertTitle from '@mui/material/AlertTitle'
import { reasonText, type Reason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'

export function LeaseNotSavedAlert({
  reason,
  marked = false,
}: {
  reason: Reason
  /** The contract was marked made, instead of a tenant added. */
  marked?: boolean
}) {
  return (
    <Alert severity="warning">
      <AlertTitle>{m.tenancy_lease_not_saved_title()}</AlertTitle>
      {marked
        ? m.tenancy_contract_marked_lease_not_saved()
        : m.tenancy_lease_not_saved()}{' '}
      {reasonText(reason).text}
    </Alert>
  )
}
