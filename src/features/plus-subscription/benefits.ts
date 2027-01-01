// What Kotivalo Plus includes, as the purchase page and the order confirmation
// tell it.
import { formatFileSize } from '#/lib/format'
import { AI_PAGES_PER_DAY } from '#/lib/receipt-reading'
import { AI_QUESTIONS_PER_DAY } from '#/lib/tax-help'
import { m } from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'
import { PLUS_STORAGE_BYTES } from '#/server/files/quota'

export function plusBenefits(locale: Locale) {
  const o = { locale }
  return [
    {
      title: m.plus_benefit_flats_title({}, o),
      text: m.plus_benefit_flats_text({}, o),
    },
    {
      title: m.plus_benefit_reminders_title({}, o),
      text: m.plus_benefit_reminders_text({}, o),
    },
    {
      title: m.plus_benefit_receipts_title({}, o),
      text: m.plus_benefit_receipts_text(
        { pages: String(AI_PAGES_PER_DAY) },
        o,
      ),
    },
    {
      title: m.plus_benefit_invoices_title({}, o),
      text: m.plus_benefit_invoices_text({}, o),
    },
    {
      title: m.plus_benefit_tax_title({}, o),
      text: m.plus_benefit_tax_text(
        { questions: String(AI_QUESTIONS_PER_DAY) },
        o,
      ),
    },
    {
      title: m.plus_benefit_owners_title({}, o),
      text: m.plus_benefit_owners_text({}, o),
    },
    {
      title: m.plus_benefit_statistics_title(
        { storage: formatFileSize(PLUS_STORAGE_BYTES, locale) },
        o,
      ),
      text: m.plus_benefit_statistics_text({}, o),
    },
  ]
}
