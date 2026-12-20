// A deposit status as a sentence, on the Tenancy page's rows and the deposit
// card of an ended tenancy (openspec: deposits, "The deposit on the tenancy
// page").
import type { DepositStatus } from '#/features/deposits/deposit'
import { formatDate, formatMoney } from '#/lib/format'
import { m } from '#/paraglide/messages.js'

export function depositStatusText(state: DepositStatus): string {
  switch (state.kind) {
    case 'none':
      return m.deposit_status_none()
    case 'held':
      return m.deposit_status_held({ amount: formatMoney(state.amount) })
    case 'pending':
      return m.deposit_status_pending()
    case 'returned':
      return state.kept > 0
        ? m.deposit_status_returned_kept({
            date: formatDate(state.on),
            amount: formatMoney(state.returned),
            kept: formatMoney(state.kept),
          })
        : m.deposit_status_returned({
            date: formatDate(state.on),
            amount: formatMoney(state.returned),
          })
  }
}
