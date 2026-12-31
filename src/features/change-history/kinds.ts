// What the change history records (openspec: change-history): each kind is
// the log event of a change to a flat's shared data, with the record its
// `subject_id` points to and the page the change links to. Pure data, shared
// by the recorder, the view and the test that every logged change is listed
// (`recorded.test.ts`).
//
// The kinds are stored data: a row keeps its kind for 90 days. Renaming a
// log event therefore keeps the old kind in this list (with its text) until
// the rows made under it are gone.

/** The kind of record a change's `subject_id` is. `null`: no record. */
export type ChangeSubject =
  'entry' | 'payment' | 'document' | 'tenancy' | 'usage_charge' | null

/** The page a change links to, while its subject (if any) still exists. */
export type ChangePage =
  | 'entry'
  | 'payment_month'
  | 'payment_year'
  | 'document'
  | 'tenancy'
  | 'deposit_return'
  | 'usage_charge'
  | 'amounts'
  | 'ownership'
  | 'none'

export interface ChangeKindInfo {
  subject: ChangeSubject
  page: ChangePage
}

const entry: ChangeKindInfo = { subject: 'entry', page: 'entry' }
const payment: ChangeKindInfo = { subject: 'payment', page: 'payment_month' }
// The oldest marked month's payment: the year is read from its month.
const paymentYear: ChangeKindInfo = { subject: 'payment', page: 'payment_year' }
const document: ChangeKindInfo = { subject: 'document', page: 'document' }
const tenancy: ChangeKindInfo = { subject: 'tenancy', page: 'tenancy' }
const depositReturn: ChangeKindInfo = {
  subject: 'tenancy',
  page: 'deposit_return',
}
const usageCharge: ChangeKindInfo = {
  subject: 'usage_charge',
  page: 'usage_charge',
}
const amounts: ChangeKindInfo = { subject: null, page: 'amounts' }
const ownership: ChangeKindInfo = { subject: null, page: 'ownership' }
const flat: ChangeKindInfo = { subject: null, page: 'none' }

export const CHANGE_KINDS = {
  'transaction.created': entry,
  'transaction.updated': entry,
  'transaction.deleted': entry,
  'rent_payment.recorded': payment,
  'rent_payment.deleted': payment,
  'rent_payment.year_recorded': paymentYear,
  'deposit.return_recorded': depositReturn,
  'deposit.return_updated': depositReturn,
  'deposit.return_deleted': depositReturn,
  'document.added': document,
  'document.changed': document,
  'document.deleted': document,
  'charge_invoice.accepted': document,
  'recurring_amount.set': amounts,
  'recurring_amount.undone': amounts,
  'recurring_amount.exception_set': amounts,
  'recurring_amount.exception_removed': amounts,
  'financing_charge.added': amounts,
  'financing_charge.renamed': amounts,
  'financing_charge.removed': amounts,
  'financing_treatment.set': amounts,
  'financing_treatment.undone': amounts,
  'tenancy.created': tenancy,
  'tenancy.updated': tenancy,
  'tenancy.ended': tenancy,
  'tenancy.contract_made': tenancy,
  'tenancy.ending_cancelled': tenancy,
  'tenancy.ending_corrected': tenancy,
  'tenancy.removed': tenancy,
  'tenancy.rent_changed': tenancy,
  'tenancy.rent_corrected': tenancy,
  'tenancy.rent_change_undone': tenancy,
  'tenancy.rent_exception_set': tenancy,
  'tenancy.rent_exception_removed': tenancy,
  'tenancy.occupants_changed': tenancy,
  'tenancy.occupants_corrected': tenancy,
  'tenancy.occupants_change_undone': tenancy,
  'tenancy.fee_added': tenancy,
  'tenancy.rent_account_set': tenancy,
  'rent_increase.terms_added': tenancy,
  'rent_increase.terms_edited': tenancy,
  'rent_increase.terms_removed': tenancy,
  'tenancy.fee_amount_set': tenancy,
  'tenancy.fee_amount_corrected': tenancy,
  'tenancy.fee_change_undone': tenancy,
  'tenancy.fee_removed': tenancy,
  'usage_charge.added': usageCharge,
  'usage_charge.amount_set': usageCharge,
  'usage_charge.amount_corrected': usageCharge,
  'usage_charge.change_undone': usageCharge,
  'usage_charge.exception_set': usageCharge,
  'usage_charge.exception_removed': usageCharge,
  'usage_charge.removed': usageCharge,
  'property.created': flat,
  'property.updated': flat,
  'building_info.contact_added': flat,
  'building_info.contact_changed': flat,
  'building_info.contact_removed': flat,
  'building_info.notes_changed': flat,
  'ownership.changed': ownership,
  'ownership.change_undone': ownership,
  'ownership.first_date_corrected': ownership,
  'sharing.invitation_accepted': ownership,
  'sharing.access_removed': ownership,
  'sharing.property_left': ownership,
  'sharing.recording_granted': ownership,
  'sharing.recording_revoked': ownership,
} as const satisfies Record<string, ChangeKindInfo>

export type ChangeKind = keyof typeof CHANGE_KINDS

export function isChangeKind(kind: string | null): kind is ChangeKind {
  return kind !== null && Object.hasOwn(CHANGE_KINDS, kind)
}

/**
 * `info` events of the features that are not changes to a flat's shared
 * data, each with the reason. `recorded.test.ts` fails on an event that is in
 * neither this list nor `CHANGE_KINDS`, and on an entry nothing logs.
 */
export const NOT_RECORDED = {
  'charge_invoice.read':
    'a reading is a suggestion: nothing of the flat changes until it is accepted',
  'charge_invoice.reading_stored':
    'a reading stored with its document is a suggestion: nothing of the flat changes until it is accepted, and the category it fills in is not a change of the flat',
  'charge_invoice.corrected':
    "the user's corrections of a reading: nothing of the flat changes until it is accepted",
  'charge_invoice.summary_corrected':
    "the user's correction of a paper's summary: text the card shows, nothing of the flat changes",
  'demo.change_refused':
    'the demo refused the change: nothing of the flat changes',
  'rent_increase.index_fetched':
    "Statistics Finland's public figures were kept: no flat's data",
  'receipt_reading.setting_changed': "The user's own choice.",
  'tax_help.question_answered':
    "a question to the tax help changes nothing: it is no flat's data and is not stored",
  'property.archived': "the user's own choice, not the flat's data",
  'property.restored': "the user's own choice, not the flat's data",
  'plus.active_flat_chosen': "the user's own choice, not the flat's data",
  'plus.payment_failed': "the user's own subscription, not the flat's data",
  'plus.purchase_withdrawn': "the user's own subscription, not the flat's data",
  'plus.purchase_started': "the user's own subscription, not the flat's data",
  'plus.subscription_ended': "the user's own subscription, not the flat's data",
  'plus.subscription_started':
    "the user's own subscription, not the flat's data",
  'property.deleted': 'the history goes with the flat',
  'sharing.invitation_sent':
    "a pending invitation isn't a member yet and is shown on the sharing page",
  'sharing.invitation_cancelled':
    "a pending invitation isn't a member yet and is shown on the sharing page",
  'sharing.invitation_declined': 'made by someone without access to the flat',
} as const satisfies Record<string, string>

/**
 * Capabilities whose `info` events are never a flat's change: they are about
 * the account or the app, not a flat's shared data.
 */
export const NOT_FLAT_CAPABILITIES = [
  'account',
  'authentication',
  // Telling others of a change already recorded.
  'change_notifications',
  'privacy',
  'reminders',
  // What the user has seen of the app's news.
  'whats_new',
] as const
