// Standalone values (amounts in tables and cards, dates in lists) are
// formatted here, in the language's own format (CONCEPT.md, i18n). Messages
// that contain a value get it already formatted from these helpers.
import { getLocale, type Locale } from '#/paraglide/runtime.js'

/** The Intl locale for each app language: the language as used in Finland. */
export const INTL_LOCALES = {
  fi: 'fi-FI',
  sv: 'sv-FI',
  en: 'en-FI',
} as const satisfies Record<Locale, string>

/** Euros from integer cents, e.g. 123456 → "1 234,56 €" in Finnish. */
export function formatMoney(cents: number, locale: Locale = getLocale()) {
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError(`Money must be integer cents, got ${String(cents)}`)
  }
  return new Intl.NumberFormat(INTL_LOCALES[locale], {
    style: 'currency',
    currency: 'EUR',
  }).format(cents / 100)
}

/**
 * Whole euros from integer cents, e.g. 126200 → "1 262 €" in Finnish and
 * "€1,262" in English. For figures that are rounded to whole euros already,
 * such as an estimate: cents that aren't whole euros are refused.
 */
export function formatEuros(cents: number, locale: Locale = getLocale()) {
  if (!Number.isSafeInteger(cents) || cents % 100 !== 0) {
    throw new RangeError(`Expected whole euros in cents, got ${String(cents)}`)
  }
  return new Intl.NumberFormat(INTL_LOCALES[locale], {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(cents / 100)
}

/**
 * A time of day as people write it in the language: "17:00" is "17.00" in
 * Finnish and Swedish and stays "17:00" in English.
 */
export function formatTime(time: string, locale: Locale = getLocale()) {
  return locale === 'en' ? time : time.replace(':', '.')
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

/** A calendar date, e.g. "2026-03-05" → "5.3.2026" in Finnish. */
export function formatDate(iso: string, locale: Locale = getLocale()) {
  const [, year, month, day] = ISO_DATE.exec(iso) ?? []
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
  // Rejects malformed strings (an invalid date throws in toISOString) and
  // dates that roll over, such as 2026-02-30.
  if (isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) {
    throw new RangeError(`Not an ISO date (YYYY-MM-DD): ${iso}`)
  }
  // The date has no time of day; format it in UTC so it never shifts a day.
  return new Intl.DateTimeFormat(INTL_LOCALES[locale], {
    timeZone: 'UTC',
  }).format(date)
}

/**
 * The day of a point in time, as it was in Finland, e.g. when an invitation
 * was sent: "20.11.2026" in Finnish.
 */
export function formatDay(instant: Date, locale: Locale = getLocale()) {
  return new Intl.DateTimeFormat(INTL_LOCALES[locale], {
    timeZone: 'Europe/Helsinki',
  }).format(instant)
}

const TIME_SEPARATORS = { fi: '.', sv: '.', en: ':' } as const satisfies Record<
  Locale,
  string
>
const TIME_WORDS = {
  fi: ' klo ',
  sv: ' kl. ',
  en: ', ',
} as const satisfies Record<Locale, string>

/**
 * The day and time of a point in time, as it was in Finland: "15.1.2027 klo
 * 14.30" in Finnish, "15.1.2027 kl. 14.30" in Swedish and "15/01/2027, 14:30"
 * in English. The time is the 24-hour clock, built from parts so ICU's own
 * wording of date and time together doesn't change it.
 */
export function formatDayTime(instant: Date, locale: Locale = getLocale()) {
  const parts = new Intl.DateTimeFormat(INTL_LOCALES[locale], {
    timeZone: 'Europe/Helsinki',
    // Finnish writes "klo 9.05"; Swedish and English pad the hour.
    hour: locale === 'fi' ? 'numeric' : '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant)
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  const time = `${part('hour')}${TIME_SEPARATORS[locale]}${part('minute')}`
  return `${formatDay(instant, locale)}${TIME_WORDS[locale]}${time}`
}

// Plain numbers: ICU formats en-FI numbers the Finnish way ("48,5") but
// en-FI money the English way ("€1,234.56"), so English uses en-GB here to
// match the money format's decimal point.
const NUMBER_LOCALES = {
  ...INTL_LOCALES,
  en: 'en-GB',
} as const satisfies Record<Locale, string>

/** A one-decimal quantity from integer tenths, e.g. 485 → "48,5" in Finnish. */
export function formatTenths(tenths: number, locale: Locale = getLocale()) {
  if (!Number.isSafeInteger(tenths)) {
    throw new RangeError(`Expected integer tenths, got ${String(tenths)}`)
  }
  return new Intl.NumberFormat(NUMBER_LOCALES[locale], {
    maximumFractionDigits: 1,
    useGrouping: false,
  }).format(tenths / 10)
}

/** A floor area from tenths of m², e.g. 485 → "48,5 m²" in Finnish. */
export function formatArea(tenths: number, locale: Locale = getLocale()) {
  return `${formatTenths(tenths, locale)}\u00a0m²`
}

/**
 * An ownership share from basis points, e.g. 5000 → "50 %" and 3333 →
 * "33,33 %" in Finnish, "50%" in English.
 */
export function formatShare(basisPoints: number, locale: Locale = getLocale()) {
  if (!Number.isSafeInteger(basisPoints)) {
    throw new RangeError(
      `Expected integer basis points, got ${String(basisPoints)}`,
    )
  }
  return new Intl.NumberFormat(NUMBER_LOCALES[locale], {
    style: 'percent',
    maximumFractionDigits: 2,
  }).format(basisPoints / 10000)
}

/**
 * A share as a number to edit in percent, without the sign: 3333 → "33,33"
 * in Finnish and "33.33" in English, as parsePercent() reads it back.
 */
export function formatPercentNumber(
  basisPoints: number,
  locale: Locale = getLocale(),
) {
  return new Intl.NumberFormat(NUMBER_LOCALES[locale], {
    maximumFractionDigits: 2,
    useGrouping: false,
  }).format(basisPoints / 100)
}

/**
 * A change of money with its sign, e.g. a new rent against the old one:
 * "+12,00 €" or "−12,00 €" in Finnish, "+€12.00" in English.
 */
export function formatMoneyChange(cents: number, locale: Locale = getLocale()) {
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError(`Money must be integer cents, got ${String(cents)}`)
  }
  return new Intl.NumberFormat(INTL_LOCALES[locale], {
    style: 'currency',
    currency: 'EUR',
    signDisplay: 'exceptZero',
  }).format(cents / 100)
}

/** A relative change in percent, one decimal, with its sign: "+5,6 %". */
export function formatPercentChange(
  percent: number,
  locale: Locale = getLocale(),
) {
  return new Intl.NumberFormat(NUMBER_LOCALES[locale], {
    style: 'percent',
    maximumFractionDigits: 1,
    signDisplay: 'exceptZero',
  }).format(percent / 100)
}

/** A month as a heading, e.g. 2026, 11 → "Marraskuu 2026" in Finnish. */
export function formatMonth(
  year: number,
  month: number,
  locale: Locale = getLocale(),
) {
  const text = new Intl.DateTimeFormat(INTL_LOCALES[locale], {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, 1)))
  return text.charAt(0).toLocaleUpperCase(INTL_LOCALES[locale]) + text.slice(1)
}

/** A month's name alone, e.g. "2026-11" → "Marraskuu" in Finnish. */
export function formatMonthName(month: string, locale: Locale = getLocale()) {
  const [year, number] = month.split('-').map(Number) as [number, number]
  const text = new Intl.DateTimeFormat(INTL_LOCALES[locale], {
    timeZone: 'UTC',
    month: 'long',
  }).format(new Date(Date.UTC(year, number - 1, 1)))
  return text.charAt(0).toLocaleUpperCase(INTL_LOCALES[locale]) + text.slice(1)
}

/** Months (`YYYY-MM`, oldest first) grouped into runs of consecutive ones. */
export function monthRuns(months: readonly string[]): string[][] {
  const index = (month: string) => {
    const [year, number] = month.split('-').map(Number) as [number, number]
    return year * 12 + number - 1
  }
  const runs: string[][] = []
  for (const month of months) {
    const run = runs.at(-1)
    const last = run?.at(-1)
    if (run && last !== undefined && index(month) === index(last) + 1) {
      run.push(month)
    } else {
      runs.push([month])
    }
  }
  return runs
}

/**
 * Months (`YYYY-MM`, oldest first) as list items, three or more consecutive
 * months as one range: "Tammikuu–marraskuu 2026" in Finnish, "January–
 * November 2026" in English, or "Marraskuu 2025–helmikuu 2026" across a year.
 */
export function formatMonthRuns(
  months: readonly string[],
  locale: Locale = getLocale(),
): string[] {
  const runs = monthRuns(months)
  const name = (month: string) => formatMonthName(month, locale)
  const yearOf = (month: string) => month.slice(0, 4)
  const lower = (text: string) =>
    locale === 'en' ? text : text.toLocaleLowerCase(INTL_LOCALES[locale])
  return runs.flatMap((run) => {
    const first = run[0]
    const last = run[run.length - 1]
    if (run.length < 3) {
      return run.map((month) =>
        formatMonth(Number(yearOf(month)), Number(month.slice(5, 7)), locale),
      )
    }
    return yearOf(first) === yearOf(last)
      ? [`${name(first)}–${lower(name(last))} ${yearOf(last)}`]
      : [`${name(first)} ${yearOf(first)}–${lower(name(last))} ${yearOf(last)}`]
  })
}

/**
 * A run of months as one text: "Tammikuu 2026" for one month, "Tammikuu–
 * kesäkuu 2026" for two or more, with both years across a year.
 */
export function formatMonthRange(
  from: string,
  to: string,
  locale: Locale = getLocale(),
): string {
  if (from === to) {
    return formatMonth(
      Number(from.slice(0, 4)),
      Number(from.slice(5, 7)),
      locale,
    )
  }
  const lower = (text: string) =>
    locale === 'en' ? text : text.toLocaleLowerCase(INTL_LOCALES[locale])
  const last = lower(formatMonthName(to, locale))
  return from.slice(0, 4) === to.slice(0, 4)
    ? `${formatMonthName(from, locale)}–${last} ${to.slice(0, 4)}`
    : `${formatMonthName(from, locale)} ${from.slice(0, 4)}–${last} ${to.slice(0, 4)}`
}

/** A date without its year, e.g. "2026-11-12" → "12.11." in Finnish. */
export function formatDayMonth(iso: string, locale: Locale = getLocale()) {
  formatDate(iso, locale) // validates
  const [year, month, day] = iso.split('-').map(Number) as [
    number,
    number,
    number,
  ]
  return new Intl.DateTimeFormat(INTL_LOCALES[locale], {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, day)))
}

/**
 * A file size: "412 kt" under a megabyte, "2,3 Mt" above, "5 Gt" from a
 * gigabyte (1024 MB), in Finnish.
 */
export function formatFileSize(bytes: number, locale: Locale = getLocale()) {
  const unit =
    bytes >= 1024 ** 3
      ? { name: 'gigabyte', size: 1024 ** 3 }
      : bytes >= 1024 ** 2
        ? { name: 'megabyte', size: 1024 ** 2 }
        : { name: 'kilobyte', size: 1024 }
  return new Intl.NumberFormat(NUMBER_LOCALES[locale], {
    style: 'unit',
    unit: unit.name,
    maximumFractionDigits: unit.name === 'kilobyte' ? 0 : 1,
  }).format(
    unit.name === 'kilobyte'
      ? // A file is at least 1 kB; nothing at all is 0 kB.
        bytes === 0
        ? 0
        : Math.max(1, bytes / 1024)
      : bytes / unit.size,
  )
}

/** Cents as an amount to edit in a field, without grouping: "1234,50". */
export function formatAmountInput(cents: number, locale: Locale = getLocale()) {
  return new Intl.NumberFormat(NUMBER_LOCALES[locale], {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: false,
  }).format(cents / 100)
}

/** A list as a sentence lists it: "A, B and C" in English, "A, B ja C" in Finnish. */
export function formatList(
  items: readonly string[],
  locale: Locale = getLocale(),
) {
  return new Intl.ListFormat(INTL_LOCALES[locale], {
    type: 'conjunction',
  }).format(items)
}
