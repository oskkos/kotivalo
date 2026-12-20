import {
  createFileRoute,
  notFound,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { useState } from 'react'
import { NotFoundView } from '#/components/NotFoundView'
import { getPaidMonths } from '#/features/rent-payments/functions'
import { paidMonthsReopened } from '#/features/rent-payments/reopened'
import { UndoDialog } from '#/features/recurring-amounts/UndoDialog'
import { getTenancy, undoTenantFee } from '#/features/tenancies/functions'
import { TenantFeeForm } from '#/features/tenancies/TenantFeeForm'
import { chargeName } from '#/lib/charge-labels'
import { formatDate, formatMoney } from '#/lib/format'
import { tenancyPageLink } from '#/features/tenancies/page-link'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/tenancy/$tenancyId/fees/$feeId',
)({
  loader: async ({ params }) => {
    const ids = { propertyId: params.propertyId, tenancyId: params.tenancyId }
    const [result, paidMonths] = await Promise.all([
      getTenancy({ data: ids }),
      getPaidMonths({ data: ids }),
    ])
    if (!result.ok || !result.fees.some((fee) => fee.id === params.feeId)) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    if (!result.canRecord) {
      throw redirect(
        tenancyPageLink(
          params.propertyId,
          result.tenancy,
          result.others,
          result.today,
        ),
      )
    }
    return { ...result, paid: paidMonths.ok ? paidMonths.paid : {} }
  },
  head: () => ({
    meta: [
      {
        title: m.amounts_form_page_title({ title: m.tenant_fee_form_title() }),
      },
    ],
  }),
  component: TenantFeeRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_tenant_fee_not_found_title()}
      text={m.reason_tenant_fee_not_found()}
      backLabel={m.property_back_to_list()}
    />
  ),
})

function TenantFeeRoute() {
  const {
    tenancy,
    others,
    rents,
    rentExceptions,
    occupants,
    fees,
    property,
    today,
    paid,
  } = Route.useLoaderData()
  const { propertyId, feeId } = Route.useParams()
  const router = useRouter()
  const [undoing, setUndoing] = useState(false)
  const fee = fees.find((f) => f.id === feeId)
  const toPage = () =>
    router.navigate(tenancyPageLink(propertyId, tenancy, others, today))
  if (!fee) {
    return null
  }
  const latest = fee.amounts.at(-1)
  const previous = fee.amounts.at(-2)
  return (
    <>
      <TenantFeeForm
        propertyId={propertyId}
        address={property.streetAddress}
        tenancy={tenancy}
        rents={rents}
        rentExceptions={rentExceptions}
        occupants={occupants}
        fees={fees}
        reopenedMonths={(before, after) =>
          paidMonthsReopened({ tenancy, before, after, paid })
        }
        fee={fee}
        onUndo={() => {
          setUndoing(true)
        }}
        onDone={async () => {
          await router.invalidate()
          await toPage()
        }}
        onClose={() => {
          void toPage()
        }}
      />
      {undoing && latest ? (
        <UndoDialog
          open
          onClose={() => {
            setUndoing(false)
          }}
          title={m.amounts_undo_title({ date: formatDate(latest.validFrom) })}
          text={
            previous
              ? m.amounts_undo_text({
                  amount: formatMoney(previous.value),
                  date: formatDate(previous.validFrom),
                })
              : m.tenant_fee_undo_remove({ name: chargeName(fee) })
          }
          undo={() =>
            undoTenantFee({
              data: { propertyId, tenancyId: tenancy.id, feeId },
            })
          }
          failureEvent="tenancy.fee_undo_failed"
          onDone={async () => {
            setUndoing(false)
            await router.invalidate()
            await toPage()
          }}
        />
      ) : null}
    </>
  )
}
