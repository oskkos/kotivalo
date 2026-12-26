// The header of a tenancy's page: the back button, the title and the flat's
// address (Design canvas: Vuokrasuhde).
import { FlatPageHeader } from '#/components/FlatPageHeader'
import { m } from '#/paraglide/messages.js'

export function TenancyHeader(props: { address: string; onBack: () => void }) {
  return (
    <FlatPageHeader
      title={m.tenancy_title()}
      line={props.address}
      backLabel={m.tenancy_back()}
      onBack={props.onBack}
    />
  )
}
