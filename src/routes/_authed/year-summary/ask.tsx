import { createFileRoute } from '@tanstack/react-router'
import { getTaxHelp } from '#/features/tax-help/functions'
import { TaxHelpPage } from '#/features/tax-help/TaxHelpPage'
import { m } from '#/paraglide/messages.js'

// A static path beside `$propertyId`: a flat's id is a UUID, so none is shadowed.
export const Route = createFileRoute('/_authed/year-summary/ask')({
  loader: () => getTaxHelp(),
  head: () => ({ meta: [{ title: m.tax_help_page_title() }] }),
  component: TaxHelpRoute,
})

function TaxHelpRoute() {
  return <TaxHelpPage view={Route.useLoaderData()} />
}
