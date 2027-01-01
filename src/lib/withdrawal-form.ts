// The model withdrawal form (Ministry of Justice decree 110/2014, annex II, as
// amended by 754/2022), filled in where Kotivalo knows the answer. The terms of
// use show it and the order confirmation carries it (openspec: plus-subscription).
import { formatDay } from '#/lib/format'
import type { Seller } from '#/lib/seller'
import { supportAddress } from '#/lib/support'
import { m } from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'

export interface WithdrawalForm {
  title: string
  lines: string[]
}

export function withdrawalForm(
  seller: Seller,
  locale: Locale,
  /** When the order was made; without it the line is left to fill in. */
  orderedAt?: Date,
): WithdrawalForm {
  const o = { locale }
  const recipient = [seller.name, seller.address, supportAddress(locale)]
    .filter((part) => part !== null)
    .join(', ')
  const date = orderedAt === undefined ? '' : formatDay(orderedAt, locale)
  return {
    title: m.plus_withdrawal_form_title({}, o),
    lines: [
      m.plus_withdrawal_form_intro({}, o),
      m.plus_withdrawal_form_to({ recipient }, o),
      m.plus_withdrawal_form_notice({ service: 'Kotivalo Plus' }, o),
      m.plus_withdrawal_form_ordered({ date }, o).trimEnd(),
      m.plus_withdrawal_form_name({}, o),
      m.plus_withdrawal_form_address({}, o),
      m.plus_withdrawal_form_signature({}, o),
      m.plus_withdrawal_form_date({}, o),
      m.plus_withdrawal_form_footnote({}, o),
    ],
  }
}
