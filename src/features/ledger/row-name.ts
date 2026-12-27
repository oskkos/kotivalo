// What a row of the income and costs page is called, on a month's card and as
// a column's heading in the table of the months.
import { chargeLabel, kindLabel } from '#/features/recurring-amounts/labels'
import { categoryLabel } from '#/features/transactions/labels'
import { chargeName } from '#/lib/charge-labels'
import type { ChargeKind } from '#/lib/charges'
import { formatMonthName } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import type { LedgerRow } from './ledger'

/** What a row is called: the tenant, the category or the charge. */
export function rowName(row: LedgerRow): string {
  const { source } = row
  switch (source.kind) {
    case 'payment':
      return source.tenantName ?? formatMonthName(source.month)
    case 'entry':
      return categoryLabel[source.category]()
    case 'deposit_damage':
      return m.flat_tax_part_deposit_damage()
    case 'month':
      if (row.part === 'maintenance_charge') {
        return kindLabel.maintenance_charge()
      }
      if (row.part === 'financing_charge') {
        return chargeLabel({ name: source.name })
      }
      return chargeName({
        kind: row.part as ChargeKind,
        description: source.name,
      })
  }
}
