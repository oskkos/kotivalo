// The order confirmation (openspec: plus-subscription, "The order
// confirmation email"): what distance selling requires on a durable medium:
// what was bought, how it renews and ends, the right to withdraw, what Plus
// includes, the seller, where to take a dispute, and the model withdrawal form
// (Ministry of Justice decree 110/2014, annex II, as amended by 754/2022). The
// layout's footer has the terms of use.
import { addDays, isoDateInFinland } from '#/lib/dates'
import { formatDate, formatDay } from '#/lib/format'
import type { PlusInterval } from '#/lib/plus-price'
import { SELLER, type Seller } from '#/lib/seller'
import { supportAddress } from '#/lib/support'
import { m } from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'
import type { EmailMessage } from '#/server/email/email'
import { renderEmail, type EmailSection } from '#/server/email/layout'
import { plusBenefits } from './benefits'
import { plusPriceText } from './price-text'
import { sellerLines } from './seller-lines'
import { WITHDRAWAL_RIGHT_DAYS } from './state'

export function orderConfirmationEmail(options: {
  to: string
  locale: Locale
  /** The app's origin. */
  appUrl: string
  subscriptionId: string
  interval: PlusInterval
  /** In cents, as bought. */
  amount: number
  startedAt: Date
  renewsAt: Date
  seller?: Seller
}): EmailMessage {
  const { locale, appUrl, seller = SELLER } = options
  const address = supportAddress(locale)
  const lastDay = addDays(
    isoDateInFinland(options.startedAt),
    WITHDRAWAL_RIGHT_DAYS,
  )
  return renderEmail({
    to: options.to,
    locale,
    appUrl,
    subject: m.plus_order_email_subject({}, { locale }),
    heading: m.plus_order_email_heading({}, { locale }),
    paragraphs: [
      m.plus_order_email_bought(
        {
          date: formatDay(options.startedAt, locale),
          price: plusPriceText(options.amount, options.interval, locale),
        },
        { locale },
      ),
      m.plus_order_email_renews(
        { date: formatDay(options.renewsAt, locale) },
        { locale },
      ),
      m.plus_order_email_end({}, { locale }),
      m.plus_order_email_withdraw(
        { date: formatDate(lastDay, locale), address },
        { locale },
      ),
    ],
    sections: [
      {
        heading: m.plus_order_email_includes({}, { locale }),
        items: plusBenefits(locale).map((benefit) => ({
          text: m.plus_order_email_benefit(benefit, { locale }),
        })),
      },
      {
        heading: m.plus_seller_heading({}, { locale }),
        items: [
          ...sellerLines(seller, locale),
          m.plus_order_email_disputes({}, { locale }),
        ].map((text) => ({ text })),
      },
      withdrawalForm(seller, options.startedAt, locale),
    ],
    action: {
      label: m.plus_order_email_action({}, { locale }),
      url: new URL('/account', appUrl).href,
    },
    // A retried send reaches the user once.
    idempotencyKey: `plus-order-${options.subscriptionId}`,
  })
}

/** The model form, filled in where Kotivalo knows the answer. */
function withdrawalForm(
  seller: Seller,
  startedAt: Date,
  locale: Locale,
): EmailSection {
  const o = { locale }
  const recipient = [seller.name, seller.address, supportAddress(locale)]
    .filter((part) => part !== null)
    .join(', ')
  return {
    heading: m.plus_withdrawal_form_title({}, o),
    items: [
      m.plus_withdrawal_form_intro({}, o),
      m.plus_withdrawal_form_to({ recipient }, o),
      m.plus_withdrawal_form_notice({ service: 'Kotivalo Plus' }, o),
      m.plus_withdrawal_form_ordered({ date: formatDay(startedAt, locale) }, o),
      m.plus_withdrawal_form_name({}, o),
      m.plus_withdrawal_form_address({}, o),
      m.plus_withdrawal_form_signature({}, o),
      m.plus_withdrawal_form_date({}, o),
      m.plus_withdrawal_form_footnote({}, o),
    ].map((text) => ({ text })),
  }
}
