// The header of a tenancy's page: the back button, the title and the flat's
// address (Design canvas: Vuokrasuhde).
import { FlatPageHeader } from '#/components/FlatPageHeader'
import { m } from '#/paraglide/messages.js'
import type { ReactNode } from 'react'

export function TenancyHeader(props: {
  address: string
  onBack: () => void
  /** The tenancy's actions, at the top right from 1200 px. */
  actions?: ReactNode
}) {
  return (
    <FlatPageHeader
      title={m.tenancy_title()}
      line={props.address}
      backLabel={m.tenancy_back()}
      onBack={props.onBack}
      wideActions={props.actions}
    />
  )
}
