// A price with its interval, "49,00 € vuodessa", as the pages, the emails and
// the payment page show it.
import { formatMoney } from '#/lib/format'
import type { PlusInterval } from '#/lib/plus-price'
import { m } from '#/paraglide/messages.js'
import { getLocale, type Locale } from '#/paraglide/runtime.js'

export function plusPriceText(
  amount: number,
  interval: PlusInterval,
  locale: Locale = getLocale(),
): string {
  const price = formatMoney(amount, locale)
  return interval === 'year'
    ? m.plus_price_year({ price }, { locale })
    : m.plus_price_month({ price }, { locale })
}
