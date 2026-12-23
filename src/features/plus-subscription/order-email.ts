// The order confirmation (openspec: plus-subscription, "The order
// confirmation email"): what was bought, how it renews and ends, and the
// right to withdraw. The layout's footer has the terms of use.
import { addDays, isoDateInFinland } from '#/lib/dates'
import { formatDate, formatDay } from '#/lib/format'
import type { PlusInterval } from '#/lib/plus-price'
import { SELLER_NAME, supportAddress } from '#/lib/support'
import { m } from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'
import type { EmailMessage } from '#/server/email/email'
import { renderEmail } from '#/server/email/layout'
import { plusPriceText } from './price-text'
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
}): EmailMessage {
  const { locale, appUrl } = options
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
      m.plus_order_email_seller({ name: SELLER_NAME, address }, { locale }),
    ],
    action: {
      label: m.plus_order_email_action({}, { locale }),
      url: new URL('/account', appUrl).href,
    },
    // A retried send reaches the user once.
    idempotencyKey: `plus-order-${options.subscriptionId}`,
  })
}
