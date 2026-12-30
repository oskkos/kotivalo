// The page of a tenancy that is not the flat's current one: an ended tenancy
// or one that starts after the current one, with the cards of the Tenancy page
// (openspec: tenancies, "The page of another tenancy"). The route supplies
// the actions; members get none.
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'
import { Page } from '#/components/Page'
import { recordingNote } from '#/features/plus/recording-note'
import type { DocumentRow } from '#/features/documents/document.repository.server'
import type { RentIncreaseTerms } from '#/features/rent-increases/terms'
import type { TenancyPeriods } from './month'
import { TenancyCards, type TenancyCardActions } from './TenancyCards'
import { TenancyHeader } from './TenancyHeader'
import type { Tenancy } from './tenancy.repository.server'

interface Props extends Omit<TenancyCardActions, 'rentInvoice'> {
  role: 'owner' | 'member'
  recording: boolean
  canRecord: boolean
  today: string
  address: string
  tenancy: Tenancy & TenancyPeriods
  leases: readonly DocumentRow[]
  increaseTerms: RentIncreaseTerms | null
  depositReturn?: {
    returnedOn: string
    rentKept: number
    damageKept: number
  }
  onBack: () => void
  /** Shown at the top of the page: a lease that wasn't saved. */
  top?: ReactNode
}

export function OtherTenancyPage(props: Props) {
  const note = recordingNote(props)
  return (
    <Page width="wide">
      <TenancyHeader
        address={props.address}
        onBack={props.onBack}
        actions={
          props.canRecord ? props.currentActions?.(props.tenancy) : undefined
        }
      />
      <Stack component="main" sx={{ gap: 1.75, px: 2.5, pt: 1.25, pb: 3 }}>
        {props.top}
        <TenancyCards {...props} />
        {note ? (
          <Typography variant="body2" color="text.secondary">
            {note}
          </Typography>
        ) : null}
      </Stack>
    </Page>
  )
}
