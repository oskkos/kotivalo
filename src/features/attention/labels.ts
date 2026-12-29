// The texts of an item of what needs attention (openspec: attention).
import {
  formatDate,
  formatList,
  formatMoney,
  formatMonthRange,
  monthRuns,
} from '#/lib/format'
import { tenantFirstNames } from '#/lib/tenant-names'
import { m } from '#/paraglide/messages.js'
import type { AttentionKind, AttentionItem, HousingDetail } from './items'

/** The details as words inside a sentence, not as field labels. */
const DETAIL_LABELS: Record<HousingDetail, () => string> = {
  name: () => m.attention_detail_housing_company_name(),
  business_id: () => m.flat_tax_business_id(),
  apartment_number: () => m.attention_detail_apartment_number(),
}

/** What a kind is called, also for a group of them. */
export function attentionKindTitle(kind: AttentionKind): string {
  switch (kind) {
    case 'deposit_return':
      return m.deposit_pending_title()
    case 'rent_unpaid':
      return m.attention_rent_title()
    case 'tenancy_ending':
      return m.attention_ending_title()
    case 'contract_not_made':
      return m.tenancy_contract_not_made()
    case 'charges_missing':
      return m.attention_charges_missing()
    case 'treatment_not_set':
      return m.attention_treatment_not_set()
    case 'housing_details_missing':
      return m.flat_tax_check_details_missing_title()
  }
}

/** The line under an item's title: who and when, or what is missing. */
export function attentionText(item: AttentionItem): string {
  switch (item.kind) {
    case 'deposit_return':
      return m.attention_deposit_text({
        name: tenantFirstNames(item.tenants),
        date: formatDate(item.deadline),
      })
    case 'rent_unpaid':
      return m.attention_rent_text({
        name: tenantFirstNames(item.tenants),
        amount: formatMoney(item.missing),
        count: item.months.length,
      })
    case 'tenancy_ending':
      return m.attention_ending_text({
        name: tenantFirstNames(item.tenants),
        date: formatDate(item.lastRentDay),
      })
    case 'contract_not_made':
      return m.attention_contract_text({
        name: tenantFirstNames(item.tenants),
        date: formatDate(item.start),
      })
    case 'charges_missing':
      return m.attention_for_7h()
    case 'treatment_not_set':
      return formatList(
        monthRuns(item.months).map((run) =>
          formatMonthRange(run[0], run[run.length - 1]),
        ),
      )
    case 'housing_details_missing':
      return m.attention_details_missing_text({
        details: formatList(
          item.missing.map((detail) => DETAIL_LABELS[detail]()),
        ),
      })
  }
}
