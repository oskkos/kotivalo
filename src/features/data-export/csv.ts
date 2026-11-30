// The data export's spreadsheets (openspec: data-export). Pure: one function
// writes a file's text from already-translated headings and cells.
//
// Excel reads a CSV by the computer's regional setting, so the separator and
// the decimal follow the app's language: `;` and a decimal comma in Finnish
// and Swedish, `,` and a decimal point in English.

export type CsvLocale = 'fi' | 'sv' | 'en'

/** A number already written for the language; never guarded as a formula. */
export interface CsvNumber {
  readonly number: string
}

/** A cell: text, a written number, or an empty field. */
export type CsvCell = string | CsvNumber | null

const BYTE_ORDER_MARK = '﻿'
const LINE_END = '\r\n'

// Also a tab or carriage return, and a formula character after spaces, which
// spreadsheet programs may skip over.
const FORMULA_START = /^[\t\r]|^\s*[=+\-@]/

function separator(locale: CsvLocale): string {
  return locale === 'en' ? ',' : ';'
}

function decimal(locale: CsvLocale): string {
  return locale === 'en' ? '.' : ','
}

/** An amount in cents as euros with two decimals: `1234,56`, `-5,00`. */
export function euros(cents: number, locale: CsvLocale): CsvNumber {
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(Math.round(cents))
  const whole = Math.floor(abs / 100)
  const fraction = String(abs % 100).padStart(2, '0')
  return { number: `${sign}${String(whole)}${decimal(locale)}${fraction}` }
}

/** A share in basis points as percents, up to two decimals: `50`, `33,33`. */
export function percent(basisPoints: number, locale: CsvLocale): CsvNumber {
  const whole = Math.floor(basisPoints / 100)
  const fraction = String(basisPoints % 100)
    .padStart(2, '0')
    .replace(/0+$/, '')
  return {
    number:
      fraction === ''
        ? String(whole)
        : `${String(whole)}${decimal(locale)}${fraction}`,
  }
}

/** A plain count or measure, such as a number of occupants. */
export function count(value: number): CsvNumber {
  return { number: String(value) }
}

/** A tenth-unit measure such as a floor area (485 is 48,5). */
export function tenths(value: number, locale: CsvLocale): CsvNumber {
  const whole = Math.floor(value / 10)
  const fraction = value % 10
  return {
    number:
      fraction === 0
        ? String(whole)
        : `${String(whole)}${decimal(locale)}${String(fraction)}`,
  }
}

function field(cell: CsvCell, locale: CsvLocale): string {
  if (cell === null) {
    return ''
  }
  const sep = separator(locale)
  // A typed note must not run as a formula in a spreadsheet program.
  const text =
    typeof cell === 'string'
      ? FORMULA_START.test(cell)
        ? `'${cell}`
        : cell
      : cell.number
  if (
    text.includes(sep) ||
    text.includes('"') ||
    text.includes('\n') ||
    text.includes('\r')
  ) {
    return `"${text.replaceAll('"', '""')}"`
  }
  return text
}

/**
 * One spreadsheet file's text: the heading row, then a line per row, in
 * UTF-8 with a byte order mark (so Excel shows ä and ö) and CRLF line ends.
 */
export function csvTable(
  headings: readonly string[],
  rows: readonly (readonly CsvCell[])[],
  locale: CsvLocale,
): string {
  const sep = separator(locale)
  const lines = [headings, ...rows].map((row) =>
    row.map((cell) => field(cell, locale)).join(sep),
  )
  return BYTE_ORDER_MARK + lines.join(LINE_END) + LINE_END
}
