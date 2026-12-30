// The links and dialogs that change a tenancy's rent, occupants, fees, deposit
// and lease, and mark its contract made, shared by the Tenancy page and the page of another tenancy
// (openspec: tenancies, "The tenancy page"). A route calls the hook, passes
// `actions` to the cards and renders `dialogs` beside the page.
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import { createLink, useRouter } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'
import { UndoDialog } from '#/features/recurring-amounts/UndoDialog'
import { chargeName } from '#/lib/charge-labels'
import { formatDate, formatMoney } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import type { IsoDate } from '#/lib/dates'
import type { Reason } from '#/lib/reasons'
import { ContractMadeDialog } from './ContractMadeDialog'
import { undoTenancyOccupants, undoTenancyRent } from './functions'
import { LeaseNotSavedAlert } from './LeaseNotSavedAlert'
import type { TenancyPeriods } from './month'
import { OccupantsDialog } from './OccupantsDialog'
import type { TenancyCardActions } from './TenancyCards'
import type { Tenancy } from './tenancy.repository.server'

const ButtonLink = createLink(Button)
const TextLink = createLink(Link)

type Actions = Omit<TenancyCardActions, 'currentActions' | 'rentInvoice'>

/**
 * The actions of the cards and the dialogs they open. `tenancies` are the ones
 * the page shows with their periods, for the undo dialogs' texts. `notice`
 * goes at the top of the page: why the lease of a contract just marked made
 * wasn't stored.
 */
export function useTenancyActions(
  propertyId: string,
  tenancies: readonly (Tenancy & TenancyPeriods)[],
  today: IsoDate,
): { actions: Actions; dialogs: ReactNode; notice: ReactNode } {
  const router = useRouter()
  const [undoingRent, setUndoingRent] = useState<Tenancy>()
  const [changingOccupants, setChangingOccupants] = useState<Tenancy>()
  const [undoingOccupants, setUndoingOccupants] = useState<Tenancy>()
  const [marking, setMarking] = useState<Tenancy>()
  // Kept only in the page's state, so a reload doesn't show it again.
  const [leaseNotSaved, setLeaseNotSaved] = useState<{
    tenancyId: string
    reason: Reason
  }>()
  const periodsOf = (tenancy: Tenancy | undefined) =>
    tenancies.find((t) => t.id === tenancy?.id)
  const undoPeriods = periodsOf(undoingOccupants)?.occupants ?? []
  const latestOccupants = undoPeriods.at(-1)
  const previousOccupants = undoPeriods.at(-2)
  const undoRents = periodsOf(undoingRent)?.rent ?? []
  const latestRent = undoRents.at(-1)
  const previousRent = undoRents.at(-2)
  const actions: Actions = {
    contractMark: (tenancy) => (
      <Button
        onClick={() => {
          setMarking(tenancy)
        }}
        sx={{ minHeight: 48 }}
      >
        {m.tenancy_contract_mark()}
      </Button>
    ),
    rentChange: (tenancy) => (
      <ButtonLink
        to="/properties/$propertyId/tenancy/$tenancyId/rent"
        params={{ propertyId, tenancyId: tenancy.id }}
        variant="outlined"
        sx={{ minHeight: 44, px: 2, flexShrink: 0 }}
      >
        {m.amounts_change()}
      </ButtonLink>
    ),
    increaseEdit: (tenancy, stored) => (
      <ButtonLink
        to="/properties/$propertyId/tenancy/$tenancyId/increase"
        params={{ propertyId, tenancyId: tenancy.id }}
        variant="outlined"
        aria-label={stored ? m.rent_increase_edit_label() : undefined}
        sx={{ alignSelf: 'flex-start', minHeight: 44, px: 2 }}
      >
        {stored ? m.tenancy_edit() : m.rent_increase_add()}
      </ButtonLink>
    ),
    exceptionAdd: (tenancy) => (
      <ButtonLink
        to="/properties/$propertyId/tenancy/$tenancyId/one-off"
        params={{ propertyId, tenancyId: tenancy.id }}
        search={{}}
        variant="outlined"
        sx={{ alignSelf: 'flex-start', minHeight: 44, px: 2, my: 1 }}
      >
        {m.month_exception_title()}
      </ButtonLink>
    ),
    exceptionLink: (tenancy, exception, row) => (
      <TextLink
        to="/properties/$propertyId/tenancy/$tenancyId/one-off"
        params={{ propertyId, tenancyId: tenancy.id }}
        search={{ month: exception.month }}
        underline="none"
        color="inherit"
        sx={{ display: 'block' }}
      >
        {row}
      </TextLink>
    ),
    onUndoRent: setUndoingRent,
    feeAdd: (tenancy) => (
      <ButtonLink
        to="/properties/$propertyId/tenancy/$tenancyId/fees/new"
        params={{ propertyId, tenancyId: tenancy.id }}
        variant="outlined"
        sx={{ minHeight: 44, px: 2, flexShrink: 0 }}
      >
        {m.tenancy_fee_add()}
      </ButtonLink>
    ),
    feeChange: (tenancy, fee) => (
      <ButtonLink
        to="/properties/$propertyId/tenancy/$tenancyId/fees/$feeId"
        params={{ propertyId, tenancyId: tenancy.id, feeId: fee.id }}
        variant="outlined"
        aria-label={m.tenancy_fee_change_label({ name: chargeName(fee) })}
        sx={{ minHeight: 44, px: 2, flexShrink: 0 }}
      >
        {m.amounts_change()}
      </ButtonLink>
    ),
    depositChange: (tenancy) => (
      <ButtonLink
        to="/properties/$propertyId/tenancy/$tenancyId/edit"
        params={{ propertyId, tenancyId: tenancy.id }}
        variant="outlined"
        sx={{ minHeight: 44, px: 2, flexShrink: 0 }}
      >
        {tenancy.deposit != null && tenancy.deposit > 0
          ? m.amounts_change()
          : m.deposit_card_add()}
      </ButtonLink>
    ),
    depositReturnLink: (tenancy, recorded) => (
      <ButtonLink
        to="/properties/$propertyId/tenancy/$tenancyId/deposit"
        params={{ propertyId, tenancyId: tenancy.id }}
        variant="outlined"
        sx={{ alignSelf: 'flex-start', minHeight: 44, px: 2 }}
      >
        {recorded ? m.deposit_form_return_open() : m.deposit_pending_action()}
      </ButtonLink>
    ),
    leaseLink: (lease, row) => (
      <TextLink
        to="/properties/$propertyId/documents/$documentId"
        params={{ propertyId, documentId: lease.id }}
        underline="none"
        color="inherit"
        sx={{ display: 'block' }}
      >
        {row}
      </TextLink>
    ),
    leaseAdd: (tenancy) => (
      <ButtonLink
        to="/properties/$propertyId/documents/new"
        params={{ propertyId }}
        search={{ kind: 'lease', tenancyId: tenancy.id }}
        variant="outlined"
        sx={{ alignSelf: 'flex-start', minHeight: 44, px: 2 }}
      >
        {m.lease_card_add()}
      </ButtonLink>
    ),
    onChangeOccupants: setChangingOccupants,
    onUndoOccupants: setUndoingOccupants,
  }
  const dialogs = (
    <>
      {marking ? (
        <ContractMadeDialog
          open
          propertyId={propertyId}
          tenancy={marking}
          today={today}
          onClose={() => {
            setMarking(undefined)
          }}
          onDone={async (reason) => {
            setMarking(undefined)
            setLeaseNotSaved(
              reason === undefined
                ? undefined
                : { tenancyId: marking.id, reason },
            )
            await router.invalidate()
          }}
        />
      ) : null}
      {changingOccupants ? (
        <OccupantsDialog
          open
          propertyId={propertyId}
          tenancyId={changingOccupants.id}
          onClose={() => {
            setChangingOccupants(undefined)
          }}
          onDone={async () => {
            setChangingOccupants(undefined)
            await router.invalidate()
          }}
        />
      ) : null}
      {undoingOccupants && latestOccupants && previousOccupants ? (
        <UndoDialog
          open
          onClose={() => {
            setUndoingOccupants(undefined)
          }}
          title={m.tenancy_occupants_undo_title({
            date: formatDate(latestOccupants.validFrom),
          })}
          text={m.tenancy_occupants_undo_text({
            persons: String(previousOccupants.value),
            date: formatDate(previousOccupants.validFrom),
          })}
          undo={() =>
            undoTenancyOccupants({
              data: { propertyId, tenancyId: undoingOccupants.id },
            })
          }
          failureEvent="tenancy.occupants_undo_failed"
          onDone={async () => {
            setUndoingOccupants(undefined)
            await router.invalidate()
          }}
        />
      ) : null}
      {undoingRent && latestRent && previousRent ? (
        <UndoDialog
          open
          onClose={() => {
            setUndoingRent(undefined)
          }}
          title={m.amounts_undo_title({
            date: formatDate(latestRent.validFrom),
          })}
          text={m.amounts_undo_text({
            amount: formatMoney(previousRent.value),
            date: formatDate(previousRent.validFrom),
          })}
          undo={() =>
            undoTenancyRent({
              data: { propertyId, tenancyId: undoingRent.id },
            })
          }
          failureEvent="tenancy.rent_undo_failed"
          onDone={async () => {
            setUndoingRent(undefined)
            await router.invalidate()
          }}
        />
      ) : null}
    </>
  )
  const notice =
    leaseNotSaved !== undefined &&
    tenancies.some((t) => t.id === leaseNotSaved.tenancyId) ? (
      <LeaseNotSavedAlert reason={leaseNotSaved.reason} marked />
    ) : null
  return { actions, dialogs, notice }
}
