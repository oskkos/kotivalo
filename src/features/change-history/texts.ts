// The text of each kind of change (openspec: change-history, "How a change
// reads"): a noun and a past participle, so the person stands apart from it.
// A `Record` of static message calls, as ESLint forbids dynamic message keys,
// so a kind without a text is a type error. The data export passes the
// user's language, as it is not the language of a request.
import { m } from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'
import type { ChangeKind } from './kinds'

export const changeText: Record<
  ChangeKind,
  (options?: { locale: Locale }) => string
> = {
  'transaction.created': (options) => m.change_transaction_created({}, options),
  'transaction.updated': (options) => m.change_transaction_updated({}, options),
  'transaction.deleted': (options) => m.change_transaction_deleted({}, options),
  'rent_payment.recorded': (options) =>
    m.change_rent_payment_recorded({}, options),
  'rent_payment.deleted': (options) =>
    m.change_rent_payment_deleted({}, options),
  'rent_payment.year_recorded': (options) =>
    m.change_rent_payment_year_recorded({}, options),
  'deposit.return_recorded': (options) =>
    m.change_deposit_return_recorded({}, options),
  'deposit.return_updated': (options) =>
    m.change_deposit_return_updated({}, options),
  'deposit.return_deleted': (options) =>
    m.change_deposit_return_deleted({}, options),
  'document.added': (options) => m.change_document_added({}, options),
  'document.changed': (options) => m.change_document_changed({}, options),
  'document.deleted': (options) => m.change_document_deleted({}, options),
  'charge_invoice.accepted': (options) =>
    m.change_charge_invoice_accepted({}, options),
  'recurring_amount.set': (options) =>
    m.change_recurring_amount_set({}, options),
  'recurring_amount.undone': (options) =>
    m.change_recurring_amount_undone({}, options),
  'recurring_amount.exception_set': (options) =>
    m.change_recurring_amount_exception_set({}, options),
  'recurring_amount.exception_removed': (options) =>
    m.change_recurring_amount_exception_removed({}, options),
  'financing_charge.added': (options) =>
    m.change_financing_charge_added({}, options),
  'financing_charge.renamed': (options) =>
    m.change_financing_charge_renamed({}, options),
  'financing_charge.removed': (options) =>
    m.change_financing_charge_removed({}, options),
  'financing_treatment.set': (options) =>
    m.change_financing_treatment_set({}, options),
  'financing_treatment.undone': (options) =>
    m.change_financing_treatment_undone({}, options),
  'tenancy.created': (options) => m.change_tenancy_created({}, options),
  'tenancy.updated': (options) => m.change_tenancy_updated({}, options),
  'tenancy.ended': (options) => m.change_tenancy_ended({}, options),
  'tenancy.contract_made': (options) =>
    m.change_tenancy_contract_made({}, options),
  'tenancy.ending_cancelled': (options) =>
    m.change_tenancy_ending_cancelled({}, options),
  'tenancy.ending_corrected': (options) =>
    m.change_tenancy_ending_corrected({}, options),
  'tenancy.removed': (options) => m.change_tenancy_removed({}, options),
  'tenancy.rent_changed': (options) =>
    m.change_tenancy_rent_changed({}, options),
  'tenancy.rent_corrected': (options) =>
    m.change_tenancy_rent_corrected({}, options),
  'tenancy.rent_change_undone': (options) =>
    m.change_tenancy_rent_change_undone({}, options),
  'tenancy.rent_exception_set': (options) =>
    m.change_tenancy_rent_exception_set({}, options),
  'tenancy.rent_exception_removed': (options) =>
    m.change_tenancy_rent_exception_removed({}, options),
  'tenancy.occupants_changed': (options) =>
    m.change_tenancy_occupants_changed({}, options),
  'tenancy.occupants_corrected': (options) =>
    m.change_tenancy_occupants_corrected({}, options),
  'tenancy.occupants_change_undone': (options) =>
    m.change_tenancy_occupants_change_undone({}, options),
  'tenancy.fee_added': (options) => m.change_tenancy_fee_added({}, options),
  'tenancy.rent_account_set': (options) =>
    m.change_tenancy_rent_account_set({}, options),
  'rent_increase.terms_added': (options) =>
    m.change_rent_increase_terms_added({}, options),
  'rent_increase.terms_edited': (options) =>
    m.change_rent_increase_terms_edited({}, options),
  'rent_increase.terms_removed': (options) =>
    m.change_rent_increase_terms_removed({}, options),
  'tenancy.fee_amount_set': (options) =>
    m.change_tenancy_fee_amount_set({}, options),
  'tenancy.fee_amount_corrected': (options) =>
    m.change_tenancy_fee_amount_corrected({}, options),
  'tenancy.fee_change_undone': (options) =>
    m.change_tenancy_fee_change_undone({}, options),
  'tenancy.fee_removed': (options) => m.change_tenancy_fee_removed({}, options),
  'usage_charge.added': (options) => m.change_usage_charge_added({}, options),
  'usage_charge.amount_set': (options) =>
    m.change_usage_charge_amount_set({}, options),
  'usage_charge.amount_corrected': (options) =>
    m.change_usage_charge_amount_corrected({}, options),
  'usage_charge.change_undone': (options) =>
    m.change_usage_charge_change_undone({}, options),
  'usage_charge.exception_set': (options) =>
    m.change_usage_charge_exception_set({}, options),
  'usage_charge.exception_removed': (options) =>
    m.change_usage_charge_exception_removed({}, options),
  'usage_charge.removed': (options) =>
    m.change_usage_charge_removed({}, options),
  'property.created': (options) => m.change_property_created({}, options),
  'property.updated': (options) => m.change_property_updated({}, options),
  'building_info.contact_added': (options) =>
    m.change_building_info_contact_added({}, options),
  'building_info.contact_changed': (options) =>
    m.change_building_info_contact_changed({}, options),
  'building_info.contact_removed': (options) =>
    m.change_building_info_contact_removed({}, options),
  'building_info.notes_changed': (options) =>
    m.change_building_info_notes_changed({}, options),
  'ownership.changed': (options) => m.change_ownership_changed({}, options),
  'ownership.change_undone': (options) =>
    m.change_ownership_change_undone({}, options),
  'ownership.first_date_corrected': (options) =>
    m.change_ownership_first_date_corrected({}, options),
  'sharing.invitation_accepted': (options) =>
    m.change_sharing_invitation_accepted({}, options),
  'sharing.access_removed': (options) =>
    m.change_sharing_access_removed({}, options),
  'sharing.property_left': (options) =>
    m.change_sharing_property_left({}, options),
  'sharing.recording_granted': (options) =>
    m.change_sharing_recording_granted({}, options),
  'sharing.recording_revoked': (options) =>
    m.change_sharing_recording_revoked({}, options),
}
