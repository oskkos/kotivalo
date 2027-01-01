// Why something failed, as a code: validation errors from Zod schemas and
// expected failures from server functions. Schemas and server functions
// return codes, never text, so the UI shows every error in the user's
// language through Paraglide (CLAUDE.md, "Forms and validation").
import { m } from '#/paraglide/messages.js'
import { formatFileSize } from './format'
import { PLUS_STORAGE_BYTES } from './free-tier'

/** Errors shown under the field they belong to. */
export type FieldReason =
  /** Buying without ticking the box for the terms of use. */
  | 'terms_not_accepted'
  | 'iban_invalid'
  | 'account_holder_required'
  | 'rent_invoice_period_reversed'
  | 'rent_invoice_period_too_long'
  | 'email_invalid'
  | 'email_required'
  | 'email_unchanged'
  | 'code_invalid'
  | 'code_wrong'
  | 'text_too_long'
  | 'street_address_required'
  | 'postcode_invalid'
  | 'business_id_invalid'
  | 'city_required'
  | 'room_count_required'
  | 'name_required'
  | 'name_too_long'
  | 'name_invalid'
  | 'invitation_already_member'
  | 'invitation_already_pending'
  | 'date_invalid'
  | 'ownership_date_in_future'
  | 'ownership_date_too_early'
  | 'ownership_date_too_late'
  | 'ownership_share_invalid'
  | 'ownership_shares_total'
  | 'ownership_no_owner'
  | 'floor_area_invalid'
  | 'amount_invalid'
  | 'month_exception_no_amount'
  /** A corrected charge invoice period has no start month. */
  | 'charge_invoice_start_required'
  /** A corrected summary point or date has no text, or one that is too long, or a time that isn't one. */
  | 'summary_text_required'
  | 'summary_text_too_long'
  | 'summary_what_required'
  | 'summary_what_too_long'
  | 'summary_time_invalid'
  | 'month_exception_same_amount'
  | 'month_exception_note_too_long'
  | 'amount_date_not_month_start'
  | 'amount_date_before_ownership'
  | 'amount_date_too_early'
  | 'treatment_date_between_changes'
  | 'rent_date_before_tenancy'
  | 'rent_date_after_tenancy'
  | 'treatment_required'
  | 'financing_charge_name_required'
  | 'financing_charge_name_too_long'
  | 'financing_charge_name_taken'
  | 'transaction_amount_invalid'
  | 'transaction_category_invalid'
  | 'transaction_improvement_deduction_invalid'
  | 'transaction_date_in_future'
  | 'transaction_date_before_ownership'
  | 'transaction_note_too_long'
  | 'receipt_unsupported_type'
  | 'receipt_too_large'
  | 'receipt_unreadable'
  | 'document_name_required'
  | 'document_name_too_long'
  | 'document_unsupported_type'
  | 'document_too_large'
  | 'document_unreadable'
  | 'tenant_name_required'
  | 'tenant_name_too_long'
  | 'tenant_phone_too_long'
  | 'tenants_too_many'
  | 'tenancy_overlaps'
  | 'tenancy_start_before_ownership'
  | 'tenancy_contract_made_in_future'
  | 'tenancy_end_before_start'
  | 'tenancy_due_day_invalid'
  | 'tenancy_notice_in_future'
  | 'tenancy_notice_before_start'
  | 'tenancy_end_before_notice'
  | 'tenancy_end_before_notice_period'
  | 'tenancy_end_after_term'
  | 'tenancy_fixed_term_notice'
  | 'rent_payment_amount_invalid'
  | 'rent_payment_date_in_future'
  | 'occupants_invalid'
  | 'deposit_amount_invalid'
  /** Rent increase terms (openspec: rent-increases). */
  | 'increase_first_year_invalid'
  | 'increase_reference_month_invalid'
  | 'increase_figure_invalid'
  | 'increase_percentage_invalid'
  | 'deposit_below_kept'
  | 'deposit_return_before_end'
  | 'deposit_return_date_in_future'
  | 'deposit_kept_exceeds_deposit'
  | 'deposit_rent_exceeds_unpaid'
  | 'deposit_kept_required'
  | 'deposit_note_too_long'
  | 'description_required'
  | 'tax_question_too_short'
  | 'tax_question_too_long'
  | 'push_service_unknown'
  /** Building info (openspec: building-info). */
  | 'phone_invalid'
  | 'link_invalid'
  | 'contact_kind_required'
  | 'contact_name_required'
  | 'contact_detail_required'
  | 'building_note_too_long'

/** Errors about the whole action, shown as an alert with a title. */
export type AlertReason =
  /** An own tax question without Kotivalo Plus (openspec: tax-help). */
  | 'tax_help_not_available'
  /** The user's day's tax questions are used; the page adds when they come back. */
  | 'tax_help_limit_reached'
  /** A tax question couldn't be answered now: the provider, AI off, everyone's limit. */
  | 'tax_help_unavailable'
  | 'rent_invoice_no_plus'
  | 'rent_account_missing'
  /** Plus is not on sale: `PAYMENTS` is off (openspec: plus-subscription). */
  | 'plus_not_for_sale'
  | 'plus_already_active'
  /** The payment provider can't be reached; nothing was changed. */
  | 'payment_unavailable'
  /** Back from the provider's management page, but the state wasn't read. */
  | 'subscription_unread'
  /** The withdrawal function has closed: the right is 14 days, the function 18. */
  | 'withdrawal_closed'
  | 'code_expired'
  | 'code_attempts_used'
  | 'limit_reached'
  | 'email_quota'
  | 'email_busy'
  | 'email_failed'
  | 'email_in_use'
  | 'property_not_found'
  | 'property_limit_reached'
  | 'free_flat_limit'
  | 'flat_read_only'
  | 'active_flat_choice_closed'
  | 'property_delete_other_owners'
  | 'invitation_not_found'
  | 'invitation_limit_reached'
  | 'invitation_daily_limit_reached'
  | 'invitation_email_quota'
  | 'invitation_email_failed'
  | 'sharing_owner_only'
  | 'recording_rights_member_only'
  | 'ownership_nothing_to_undo'
  | 'ownership_invalid'
  | 'amount_nothing_to_undo'
  | 'treatment_nothing_to_undo'
  | 'financing_charge_not_found'
  | 'transaction_not_found'
  | 'document_not_found'
  | 'storage_quota_full'
  /** A flat has its ten building contacts (openspec: building-info). */
  | 'building_contact_limit'
  | 'building_contact_not_found'
  | 'tenancy_not_found'
  | 'tenancy_already_ending'
  | 'tenancy_contract_already_made'
  | 'tenancy_not_ending'
  | 'tenancy_already_ended'
  | 'tenancy_cancel_later_tenancy'
  | 'tenancy_correction_conflicts_ending'
  | 'tenancy_has_payments_outside'
  | 'tenancy_rent_exception_outside'
  | 'tenancy_has_payments'
  | 'tenancy_remove_has_deposit_return'
  | 'tenancy_has_rent_after_end'
  | 'tenancy_start_after_rent_change'
  | 'occupants_nothing_to_undo'
  | 'tenant_fee_not_found'
  | 'usage_charge_not_found'
  | 'tenancy_has_changes_after_end'
  | 'tenancy_has_deposit_return'
  | 'deposit_not_set'
  | 'deposit_return_exists'
  | 'rent_payment_from_deposit'
  | 'tenancy_start_after_change'
  | 'rent_payment_month_outside_tenancy'
  | 'rent_payment_not_found'
  /** A year's months to mark changed since they were shown; the list is read again. */
  | 'rent_payments_changed'
  /** The tenancy changed since its correction form was opened. */
  | 'tenancy_changed'
  /** The amounts changed since they were read; the page reloads them. */
  | 'amount_changed'
  /** A paper's reading changed since its summary was opened for correcting. */
  | 'paper_changed'
  /** The charge invoice's suggestion differs from the one the user saw. */
  | 'charge_invoice_changed'
  /** The suggestion has a problem the user must correct first. */
  | 'charge_invoice_blocked'
  | 'month_exception_not_found'
  /** The open demo saves nothing (openspec: public-demo). */
  | 'demo_read_only'
  /** The open demo sends nothing to AI. */
  | 'demo_no_ai'
  /** A request never reached the server: offline or cancelled. */
  | 'network'
  /** A request failed in a way the app doesn't expect (a server error). */
  | 'unexpected'

export type Reason = FieldReason | AlertReason

export interface ReasonText {
  /** Set for alerts. */
  title?: string
  text: string
}

// Static keys: Paraglide's no-dynamic-message-access rule holds, and
// messages.test.ts checks every key exists in every language.
const texts: Record<Reason, () => ReasonText> = {
  terms_not_accepted: () => ({ text: m.reason_terms_not_accepted() }),
  iban_invalid: () => ({ text: m.reason_iban_invalid() }),
  account_holder_required: () => ({ text: m.reason_account_holder_required() }),
  rent_invoice_period_reversed: () => ({
    text: m.reason_rent_invoice_period_reversed(),
  }),
  rent_invoice_period_too_long: () => ({
    text: m.reason_rent_invoice_period_too_long(),
  }),
  rent_invoice_no_plus: () => ({
    title: m.reason_rent_invoice_no_plus_title(),
    text: m.reason_rent_invoice_no_plus(),
  }),
  rent_account_missing: () => ({ text: m.reason_rent_account_missing() }),
  plus_not_for_sale: () => ({
    title: m.reason_plus_not_for_sale_title(),
    text: m.reason_plus_not_for_sale(),
  }),
  plus_already_active: () => ({
    title: m.reason_plus_already_active_title(),
    text: m.reason_plus_already_active(),
  }),
  payment_unavailable: () => ({
    title: m.reason_payment_unavailable_title(),
    text: m.reason_payment_unavailable(),
  }),
  subscription_unread: () => ({
    title: m.reason_subscription_unread_title(),
    text: m.reason_subscription_unread(),
  }),
  withdrawal_closed: () => ({
    title: m.reason_withdrawal_closed_title(),
    text: m.reason_withdrawal_closed(),
  }),
  email_invalid: () => ({ text: m.reason_email_invalid() }),
  email_required: () => ({ text: m.reason_email_required() }),
  email_unchanged: () => ({ text: m.reason_email_unchanged() }),
  code_invalid: () => ({ text: m.reason_code_invalid() }),
  code_wrong: () => ({ text: m.reason_code_wrong() }),
  text_too_long: () => ({ text: m.reason_text_too_long() }),
  street_address_required: () => ({ text: m.reason_street_address_required() }),
  postcode_invalid: () => ({ text: m.reason_postcode_invalid() }),
  business_id_invalid: () => ({ text: m.reason_business_id_invalid() }),
  city_required: () => ({ text: m.reason_city_required() }),
  room_count_required: () => ({ text: m.reason_room_count_required() }),
  name_required: () => ({ text: m.reason_name_required() }),
  name_too_long: () => ({ text: m.reason_name_too_long() }),
  name_invalid: () => ({ text: m.reason_name_invalid() }),
  invitation_already_member: () => ({
    text: m.reason_invitation_already_member(),
  }),
  invitation_already_pending: () => ({
    text: m.reason_invitation_already_pending(),
  }),
  date_invalid: () => ({ text: m.reason_date_invalid() }),
  ownership_date_in_future: () => ({
    text: m.reason_ownership_date_in_future(),
  }),
  ownership_date_too_early: () => ({
    text: m.reason_ownership_date_too_early(),
  }),
  ownership_date_too_late: () => ({ text: m.reason_ownership_date_too_late() }),
  ownership_share_invalid: () => ({ text: m.reason_ownership_share_invalid() }),
  ownership_shares_total: () => ({ text: m.reason_ownership_shares_total() }),
  ownership_no_owner: () => ({ text: m.reason_ownership_no_owner() }),
  floor_area_invalid: () => ({ text: m.reason_floor_area_invalid() }),
  amount_invalid: () => ({ text: m.reason_amount_invalid() }),
  charge_invoice_start_required: () => ({
    text: m.reason_charge_invoice_start_required(),
  }),
  summary_text_required: () => ({ text: m.reason_summary_text_required() }),
  summary_text_too_long: () => ({ text: m.reason_summary_text_too_long() }),
  summary_what_required: () => ({ text: m.reason_summary_what_required() }),
  summary_what_too_long: () => ({ text: m.reason_summary_what_too_long() }),
  summary_time_invalid: () => ({ text: m.reason_summary_time_invalid() }),
  month_exception_no_amount: () => ({
    text: m.reason_month_exception_no_amount(),
  }),
  month_exception_same_amount: () => ({
    text: m.reason_month_exception_same_amount(),
  }),
  month_exception_note_too_long: () => ({
    text: m.reason_month_exception_note_too_long(),
  }),
  amount_date_not_month_start: () => ({
    text: m.reason_amount_date_not_month_start(),
  }),
  amount_date_before_ownership: () => ({
    text: m.reason_amount_date_before_ownership(),
  }),
  amount_date_too_early: () => ({ text: m.reason_amount_date_too_early() }),
  treatment_date_between_changes: () => ({
    text: m.reason_treatment_date_between_changes(),
  }),
  rent_date_before_tenancy: () => ({
    text: m.reason_rent_date_before_tenancy(),
  }),
  rent_date_after_tenancy: () => ({
    text: m.reason_rent_date_after_tenancy(),
  }),
  treatment_required: () => ({ text: m.reason_treatment_required() }),
  financing_charge_name_required: () => ({
    text: m.reason_financing_charge_name_required(),
  }),
  financing_charge_name_too_long: () => ({
    text: m.reason_financing_charge_name_too_long(),
  }),
  financing_charge_name_taken: () => ({
    text: m.reason_financing_charge_name_taken(),
  }),
  transaction_amount_invalid: () => ({
    text: m.reason_transaction_amount_invalid(),
  }),
  transaction_category_invalid: () => ({
    text: m.reason_transaction_category_invalid(),
  }),
  transaction_improvement_deduction_invalid: () => ({
    text: m.reason_transaction_improvement_deduction_invalid(),
  }),
  transaction_date_in_future: () => ({
    text: m.reason_transaction_date_in_future(),
  }),
  transaction_date_before_ownership: () => ({
    text: m.reason_transaction_date_before_ownership(),
  }),
  transaction_note_too_long: () => ({
    text: m.reason_transaction_note_too_long(),
  }),
  receipt_unsupported_type: () => ({
    text: m.reason_receipt_unsupported_type(),
  }),
  receipt_too_large: () => ({ text: m.reason_receipt_too_large() }),
  receipt_unreadable: () => ({ text: m.reason_receipt_unreadable() }),
  document_name_required: () => ({ text: m.reason_document_name_required() }),
  document_name_too_long: () => ({ text: m.reason_document_name_too_long() }),
  document_unsupported_type: () => ({
    text: m.reason_document_unsupported_type(),
  }),
  document_too_large: () => ({ text: m.reason_document_too_large() }),
  document_unreadable: () => ({ text: m.reason_document_unreadable() }),
  deposit_amount_invalid: () => ({ text: m.reason_deposit_amount_invalid() }),
  increase_first_year_invalid: () => ({
    text: m.reason_increase_first_year_invalid(),
  }),
  increase_reference_month_invalid: () => ({
    text: m.reason_increase_reference_month_invalid(),
  }),
  increase_figure_invalid: () => ({
    text: m.reason_increase_figure_invalid(),
  }),
  increase_percentage_invalid: () => ({
    text: m.reason_increase_percentage_invalid(),
  }),
  deposit_below_kept: () => ({ text: m.reason_deposit_below_kept() }),
  deposit_return_before_end: () => ({
    text: m.reason_deposit_return_before_end(),
  }),
  push_service_unknown: () => ({ text: m.reason_push_service_unknown() }),
  phone_invalid: () => ({ text: m.reason_phone_invalid() }),
  link_invalid: () => ({ text: m.reason_link_invalid() }),
  contact_kind_required: () => ({ text: m.reason_contact_kind_required() }),
  contact_name_required: () => ({ text: m.reason_contact_name_required() }),
  contact_detail_required: () => ({
    text: m.reason_contact_detail_required(),
  }),
  building_note_too_long: () => ({ text: m.reason_building_note_too_long() }),
  building_contact_limit: () => ({
    title: m.reason_building_contact_limit_title(),
    text: m.reason_building_contact_limit(),
  }),
  building_contact_not_found: () => ({
    title: m.reason_building_contact_not_found_title(),
    text: m.reason_building_contact_not_found(),
  }),
  deposit_return_date_in_future: () => ({
    text: m.reason_deposit_return_date_in_future(),
  }),
  deposit_kept_exceeds_deposit: () => ({
    text: m.reason_deposit_kept_exceeds_deposit(),
  }),
  deposit_rent_exceeds_unpaid: () => ({
    text: m.reason_deposit_rent_exceeds_unpaid(),
  }),
  deposit_kept_required: () => ({ text: m.reason_deposit_kept_required() }),
  deposit_note_too_long: () => ({ text: m.reason_deposit_note_too_long() }),
  tenant_name_required: () => ({ text: m.reason_tenant_name_required() }),
  tenant_name_too_long: () => ({ text: m.reason_tenant_name_too_long() }),
  tenant_phone_too_long: () => ({ text: m.reason_tenant_phone_too_long() }),
  tenants_too_many: () => ({ text: m.reason_tenants_too_many() }),
  tenancy_overlaps: () => ({ text: m.reason_tenancy_overlaps() }),
  tenancy_start_before_ownership: () => ({
    text: m.reason_tenancy_start_before_ownership(),
  }),
  tenancy_contract_made_in_future: () => ({
    text: m.reason_tenancy_contract_made_in_future(),
  }),
  tenancy_end_before_start: () => ({
    text: m.reason_tenancy_end_before_start(),
  }),
  tenancy_due_day_invalid: () => ({ text: m.reason_tenancy_due_day_invalid() }),
  tenancy_notice_in_future: () => ({
    text: m.reason_tenancy_notice_in_future(),
  }),
  tenancy_notice_before_start: () => ({
    text: m.reason_tenancy_notice_before_start(),
  }),
  tenancy_end_before_notice: () => ({
    text: m.reason_tenancy_end_before_notice(),
  }),
  tenancy_end_before_notice_period: () => ({
    text: m.reason_tenancy_end_before_notice_period(),
  }),
  tenancy_end_after_term: () => ({ text: m.reason_tenancy_end_after_term() }),
  tenancy_fixed_term_notice: () => ({
    text: m.reason_tenancy_fixed_term_notice(),
  }),
  code_expired: () => ({
    title: m.reason_code_expired_title(),
    text: m.reason_code_expired(),
  }),
  code_attempts_used: () => ({
    title: m.reason_code_attempts_used_title(),
    text: m.reason_code_attempts_used(),
  }),
  tax_question_too_short: () => ({ text: m.reason_tax_question_too_short() }),
  tax_question_too_long: () => ({ text: m.reason_tax_question_too_long() }),
  tax_help_not_available: () => ({
    title: m.reason_tax_help_not_available_title(),
    text: m.reason_tax_help_not_available(),
  }),
  tax_help_limit_reached: () => ({
    title: m.reason_tax_help_limit_reached_title(),
    text: m.reason_tax_help_limit_reached(),
  }),
  tax_help_unavailable: () => ({
    title: m.reason_tax_help_unavailable_title(),
    text: m.reason_tax_help_unavailable(),
  }),
  limit_reached: () => ({
    title: m.reason_limit_reached_title(),
    text: m.reason_limit_reached(),
  }),
  email_quota: () => ({
    title: m.reason_email_quota_title(),
    text: m.reason_email_quota(),
  }),
  email_busy: () => ({
    title: m.reason_email_busy_title(),
    text: m.reason_email_busy(),
  }),
  email_failed: () => ({
    title: m.reason_email_failed_title(),
    text: m.reason_email_failed(),
  }),
  email_in_use: () => ({
    title: m.reason_email_in_use_title(),
    text: m.reason_email_in_use(),
  }),
  deposit_not_set: () => ({
    title: m.reason_deposit_not_set_title(),
    text: m.reason_deposit_not_set(),
  }),
  deposit_return_exists: () => ({
    title: m.reason_deposit_return_exists_title(),
    text: m.reason_deposit_return_exists(),
  }),
  rent_payments_changed: () => ({
    title: m.reason_rent_payments_changed_title(),
    text: m.reason_rent_payments_changed(),
  }),
  rent_payment_from_deposit: () => ({
    title: m.reason_rent_payment_from_deposit_title(),
    text: m.reason_rent_payment_from_deposit(),
  }),
  tenancy_has_deposit_return: () => ({
    title: m.reason_tenancy_has_deposit_return_title(),
    text: m.reason_tenancy_has_deposit_return(),
  }),
  property_delete_other_owners: () => ({
    title: m.reason_property_delete_other_owners_title(),
    text: m.reason_property_delete_other_owners(),
  }),
  property_not_found: () => ({
    title: m.reason_property_not_found_title(),
    text: m.reason_property_not_found(),
  }),
  property_limit_reached: () => ({
    title: m.reason_property_limit_reached_title(),
    text: m.reason_property_limit_reached(),
  }),
  active_flat_choice_closed: () => ({
    title: m.reason_active_flat_choice_closed_title(),
    text: m.reason_active_flat_choice_closed(),
  }),
  flat_read_only: () => ({
    title: m.reason_flat_read_only_title(),
    text: m.reason_flat_read_only(),
  }),
  free_flat_limit: () => ({
    title: m.reason_free_flat_limit_title(),
    text: m.reason_free_flat_limit(),
  }),
  invitation_not_found: () => ({
    title: m.reason_invitation_not_found_title(),
    text: m.reason_invitation_not_found(),
  }),
  invitation_limit_reached: () => ({
    title: m.reason_invitation_limit_reached_title(),
    text: m.reason_invitation_limit_reached(),
  }),
  invitation_daily_limit_reached: () => ({
    title: m.reason_invitation_daily_limit_reached_title(),
    text: m.reason_invitation_daily_limit_reached(),
  }),
  invitation_email_quota: () => ({
    title: m.reason_invitation_email_quota_title(),
    text: m.reason_invitation_email_quota(),
  }),
  invitation_email_failed: () => ({
    title: m.reason_invitation_email_failed_title(),
    text: m.reason_invitation_email_failed(),
  }),
  sharing_owner_only: () => ({
    title: m.reason_sharing_owner_only_title(),
    text: m.reason_sharing_owner_only(),
  }),
  recording_rights_member_only: () => ({
    title: m.reason_recording_rights_member_only_title(),
    text: m.reason_recording_rights_member_only(),
  }),
  ownership_nothing_to_undo: () => ({
    title: m.reason_ownership_nothing_to_undo_title(),
    text: m.reason_ownership_nothing_to_undo(),
  }),
  ownership_invalid: () => ({
    title: m.reason_ownership_invalid_title(),
    text: m.reason_ownership_invalid(),
  }),
  amount_nothing_to_undo: () => ({
    title: m.reason_amount_nothing_to_undo_title(),
    text: m.reason_amount_nothing_to_undo(),
  }),
  treatment_nothing_to_undo: () => ({
    title: m.reason_treatment_nothing_to_undo_title(),
    text: m.reason_treatment_nothing_to_undo(),
  }),
  financing_charge_not_found: () => ({
    title: m.reason_financing_charge_not_found_title(),
    text: m.reason_financing_charge_not_found(),
  }),
  transaction_not_found: () => ({
    title: m.reason_transaction_not_found_title(),
    text: m.reason_transaction_not_found(),
  }),
  document_not_found: () => ({
    title: m.reason_document_not_found_title(),
    text: m.reason_document_not_found(),
  }),
  storage_quota_full: () => ({
    title: m.reason_storage_quota_full_title(),
    text: m.reason_storage_quota_full(),
  }),
  tenancy_not_found: () => ({
    title: m.reason_tenancy_not_found_title(),
    text: m.reason_tenancy_not_found(),
  }),
  tenancy_contract_already_made: () => ({
    title: m.reason_tenancy_contract_already_made_title(),
    text: m.reason_tenancy_contract_already_made(),
  }),
  tenancy_already_ending: () => ({
    title: m.reason_tenancy_already_ending_title(),
    text: m.reason_tenancy_already_ending(),
  }),
  tenancy_not_ending: () => ({
    title: m.reason_tenancy_not_ending_title(),
    text: m.reason_tenancy_not_ending(),
  }),
  tenancy_already_ended: () => ({
    title: m.reason_tenancy_already_ended_title(),
    text: m.reason_tenancy_already_ended(),
  }),
  tenancy_cancel_later_tenancy: () => ({
    title: m.reason_tenancy_cancel_later_tenancy_title(),
    text: m.reason_tenancy_cancel_later_tenancy(),
  }),
  tenancy_correction_conflicts_ending: () => ({
    title: m.reason_tenancy_correction_conflicts_ending_title(),
    text: m.reason_tenancy_correction_conflicts_ending(),
  }),
  tenancy_rent_exception_outside: () => ({
    title: m.reason_tenancy_rent_exception_outside_title(),
    text: m.reason_tenancy_rent_exception_outside(),
  }),
  tenancy_has_payments_outside: () => ({
    title: m.reason_tenancy_has_payments_outside_title(),
    text: m.reason_tenancy_has_payments_outside(),
  }),
  tenancy_has_rent_after_end: () => ({
    title: m.reason_tenancy_has_rent_after_end_title(),
    text: m.reason_tenancy_has_rent_after_end(),
  }),
  occupants_nothing_to_undo: () => ({
    title: m.reason_occupants_nothing_to_undo_title(),
    text: m.reason_occupants_nothing_to_undo(),
  }),
  tenancy_has_changes_after_end: () => ({
    title: m.reason_tenancy_has_changes_after_end_title(),
    text: m.reason_tenancy_has_changes_after_end(),
  }),
  tenancy_start_after_change: () => ({
    title: m.reason_tenancy_start_after_change_title(),
    text: m.reason_tenancy_start_after_change(),
  }),
  tenancy_start_after_rent_change: () => ({
    title: m.reason_tenancy_start_after_rent_change_title(),
    text: m.reason_tenancy_start_after_rent_change(),
  }),
  tenancy_has_payments: () => ({
    title: m.reason_tenancy_has_payments_title(),
    text: m.reason_tenancy_has_payments(),
  }),
  tenancy_remove_has_deposit_return: () => ({
    title: m.reason_tenancy_remove_has_deposit_return_title(),
    text: m.reason_tenancy_remove_has_deposit_return(),
  }),
  occupants_invalid: () => ({ text: m.reason_occupants_invalid() }),
  description_required: () => ({ text: m.reason_description_required() }),
  usage_charge_not_found: () => ({
    title: m.reason_usage_charge_not_found_title(),
    text: m.reason_usage_charge_not_found(),
  }),
  tenant_fee_not_found: () => ({
    title: m.reason_tenant_fee_not_found_title(),
    text: m.reason_tenant_fee_not_found(),
  }),
  rent_payment_amount_invalid: () => ({
    text: m.reason_rent_payment_amount_invalid(),
  }),
  rent_payment_date_in_future: () => ({
    text: m.reason_rent_payment_date_in_future(),
  }),
  rent_payment_month_outside_tenancy: () => ({
    title: m.reason_rent_payment_month_outside_tenancy_title(),
    text: m.reason_rent_payment_month_outside_tenancy(),
  }),
  rent_payment_not_found: () => ({
    title: m.reason_rent_payment_not_found_title(),
    text: m.reason_rent_payment_not_found(),
  }),
  month_exception_not_found: () => ({
    title: m.reason_month_exception_not_found_title(),
    text: m.reason_month_exception_not_found(),
  }),
  amount_changed: () => ({
    title: m.reason_amount_changed_title(),
    text: m.reason_amount_changed(),
  }),
  tenancy_changed: () => ({
    title: m.reason_tenancy_changed_title(),
    text: m.reason_tenancy_changed(),
  }),
  paper_changed: () => ({
    title: m.reason_paper_changed_title(),
    text: m.reason_paper_changed(),
  }),
  charge_invoice_changed: () => ({
    title: m.reason_charge_invoice_changed_title(),
    text: m.reason_charge_invoice_changed(),
  }),
  charge_invoice_blocked: () => ({
    title: m.reason_charge_invoice_blocked_title(),
    text: m.reason_charge_invoice_blocked(),
  }),
  demo_read_only: () => ({
    title: m.reason_demo_read_only_title(),
    text: m.reason_demo_read_only(),
  }),
  demo_no_ai: () => ({
    title: m.reason_demo_no_ai_title(),
    text: m.reason_demo_no_ai(),
  }),
  network: () => ({
    title: m.reason_network_title(),
    text: m.reason_network(),
  }),
  unexpected: () => ({
    title: m.reason_unexpected_title(),
    text: m.reason_unexpected(),
  }),
}

export function isReason(value: unknown): value is Reason {
  return typeof value === 'string' && Object.hasOwn(texts, value)
}

/**
 * The line on what Kotivalo Plus gives, shown with the Plus mark under the
 * alert of a reason the free tier causes (openspec: plus, "The Plus mark in
 * the app"); nothing for other reasons.
 */
export function plusLine(reason: Reason): string | undefined {
  if (reason === 'free_flat_limit') {
    return m.plus_free_limit_plus()
  }
  if (reason === 'rent_invoice_no_plus') {
    return m.rent_invoice_plus_line()
  }
  if (reason === 'storage_quota_full') {
    return m.plus_storage_line({ storage: formatFileSize(PLUS_STORAGE_BYTES) })
  }
  return undefined
}

/** The text for a reason, in the current language. */
export function reasonText(reason: Reason): ReasonText {
  return texts[reason]()
}
