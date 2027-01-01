// The confirmation of a withdrawal (openspec: plus-subscription, "Withdrawing
// from the purchase"): the notice's content, and the date and time it was
// sent, which the law asks for. True also when the refund is still to come.
import { formatDay, formatDayTime } from '#/lib/format'
import type { PlusInterval } from '#/lib/plus-price'
import { SELLER } from '#/lib/seller'
import { supportAddress } from '#/lib/support'
import { m } from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'
import type { EmailMessage } from '#/server/email/email'
import { renderEmail } from '#/server/email/layout'
import { plusPriceText } from './price-text'

export function withdrawalEmail(options: {
  to: string
  locale: Locale
  /** The app's origin. */
  appUrl: string
  subscriptionId: string
  /** The name on the notice, as the user gave it. */
  name: string
  interval: PlusInterval
  /** In cents, as bought. */
  amount: number
  startedAt: Date
  withdrawnAt: Date
}): EmailMessage {
  const { locale } = options
  return renderEmail({
    to: options.to,
    locale,
    appUrl: options.appUrl,
    subject: m.plus_withdraw_email_subject({}, { locale }),
    heading: m.plus_withdraw_email_heading({}, { locale }),
    paragraphs: [
      m.plus_withdraw_email_notice(
        {
          name: options.name,
          time: formatDayTime(options.withdrawnAt, locale),
        },
        { locale },
      ),
      m.plus_withdraw_email_purchase(
        {
          date: formatDay(options.startedAt, locale),
          price: plusPriceText(options.amount, options.interval, locale),
        },
        { locale },
      ),
      m.plus_withdraw_email_refund({}, { locale }),
      m.plus_order_email_seller(
        { name: SELLER.name, address: supportAddress(locale) },
        { locale },
      ),
    ],
    // A retried send reaches the user once.
    idempotencyKey: `plus-withdrawal-${options.subscriptionId}`,
  })
}
