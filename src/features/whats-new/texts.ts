// Each entry's messages (openspec: whats-new, "The entries of what is new").
// The keys are `whats_new_<id>_title` and `_text`: `pnpm news:check` reads the
// Finnish ones by key.
import { m } from '#/paraglide/messages.js'
import type { ENTRIES, EntryId } from './entries'

type BigId = Extract<(typeof ENTRIES)[number], { size: 'big' }>['id']

interface EntryTexts {
  text: () => string
}

export const TEXTS: Record<BigId, EntryTexts & { title: () => string }> &
  Record<Exclude<EntryId, BigId>, EntryTexts> = {
  'buy-plus': {
    title: () => m.whats_new_buy_plus_title(),
    text: () => m.whats_new_buy_plus_text(),
  },
  'rent-increase': {
    title: () => m.whats_new_rent_increase_title(),
    text: () => m.whats_new_rent_increase_text(),
  },
  'several-tenants': {
    text: () => m.whats_new_several_tenants_text(),
  },
  attention: {
    title: () => m.whats_new_attention_title(),
    text: () => m.whats_new_attention_text(),
  },
  'wide-screens': {
    text: () => m.whats_new_wide_screens_text(),
  },
  'tax-help': {
    title: () => m.whats_new_tax_help_title(),
    text: () => m.whats_new_tax_help_text(),
  },
  'building-info': {
    text: () => m.whats_new_building_info_text(),
  },
  'housing-company-papers': {
    title: () => m.whats_new_housing_company_papers_title(),
    text: () => m.whats_new_housing_company_papers_text(),
  },
  'receipt-reading': {
    title: () => m.whats_new_receipt_reading_title(),
    text: () => m.whats_new_receipt_reading_text(),
  },
  ledger: {
    title: () => m.whats_new_ledger_title(),
    text: () => m.whats_new_ledger_text(),
  },
  'year-rent-paid': {
    text: () => m.whats_new_year_rent_paid_text(),
  },
  'remove-tenancy': {
    text: () => m.whats_new_remove_tenancy_text(),
  },
  'rent-invoice': {
    title: () => m.whats_new_rent_invoice_title(),
    text: () => m.whats_new_rent_invoice_text(),
  },
  statistics: {
    title: () => m.whats_new_statistics_title(),
    text: () => m.whats_new_statistics_text(),
  },
  'email-and-install': {
    text: () => m.whats_new_email_and_install_text(),
  },
  'recording-rights': {
    text: () => m.whats_new_recording_rights_text(),
  },
  'change-history': {
    text: () => m.whats_new_change_history_text(),
  },
  reminders: {
    title: () => m.whats_new_reminders_title(),
    text: () => m.whats_new_reminders_text(),
  },
  'improvement-deduction': {
    text: () => m.whats_new_improvement_deduction_text(),
  },
  'one-off-months': {
    text: () => m.whats_new_one_off_months_text(),
  },
}

/** An entry's texts; only a big entry has a title. */
export function textsOf(id: EntryId): {
  title?: () => string
  text: () => string
} {
  return TEXTS[id]
}
