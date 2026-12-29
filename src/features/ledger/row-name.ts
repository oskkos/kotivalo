// What a row of the income and costs page is called, on a month's card and as
// a column's heading in the table of the months.
import { chargeLabel, kindLabel } from '#/features/recurring-amounts/labels'
import { categoryLabel } from '#/features/transactions/labels'
import { chargeName } from '#/lib/charge-labels'
import type { ChargeKind } from '#/lib/charges'
import { formatMonthName } from '#/lib/format'
import { tenantLabels, type TenantName } from '#/lib/tenant-names'
import { m } from '#/paraglide/messages.js'
import type { Ledger, LedgerRow } from './ledger'

/**
 * The tenancies' names on the page, by tenancy id: first names, or full names
 * for the tenancies whose first names read the same (openspec: tenancies,
 * "How a tenancy's tenants are named").
 */
export function ledgerLabels(ledger: Ledger): Record<string, string> {
  const byTenancy = new Map<string, readonly TenantName[]>()
  for (const month of ledger.months) {
    for (const { source } of month.rows) {
      if (
        (source.kind === 'payment' || source.kind === 'deposit_damage') &&
        source.tenants !== null
      ) {
        byTenancy.set(source.tenancyId, source.tenants)
      }
    }
  }
  return tenantLabels([...byTenancy].map(([id, tenants]) => ({ id, tenants })))
}

/** What a row is called: the tenant, the category or the charge. */
export function rowName(
  row: LedgerRow,
  labels: Record<string, string>,
): string {
  const { source } = row
  switch (source.kind) {
    case 'payment':
      return source.tenants === null
        ? formatMonthName(source.month)
        : (labels[source.tenancyId] ?? formatMonthName(source.month))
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
