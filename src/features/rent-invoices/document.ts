// The rent invoice's model and its shared texts (openspec: rent-invoices,
// "What a rent invoice shows", "The language of a rent invoice"): the model of
// a PDF, the payee and payer lines and the month's texts, all in the language
// the user chose, whatever the app's. Pure.
import type { SharedBlock } from '#/components/pdf/types'
import { slug } from '#/features/year-summary/pdf-file-name'
import {
  formatDate,
  formatMonth,
  formatMonthName,
  formatMoney,
  INTL_LOCALES,
} from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'
import type { ChargeKind } from '#/server/db/schema'
import { groupIban } from './iban'
import type { InvoiceMonth, InvoicePart, RentInvoiceData } from './invoice-data'
import type { ProratedDays } from '#/features/rent-payments/status'
import { fullName, tenantNames } from '#/lib/tenant-names'

/** A labelled value of the credit transfer part. */
export interface SlipField {
  label: string
  value: string
}

/**
 * The credit transfer part at the foot of a page (openspec: rent-invoices,
 * "The credit transfer part of a rent invoice"): its labelled values, and the
 * virtual barcode's digits and the Code 128 widths, null when the amount has
 * no barcode.
 */
export interface SlipBlock {
  kind: 'slip'
  account: SlipField
  payee: SlipField
  payer: SlipField
  /**
   * The payer with the first tenant's name and *ja muut* in place of every name,
   * for when the names don't fit on one line; null with one tenant.
   */
  payerShort: string | null
  reference: SlipField
  due: SlipField
  amount: SlipField
  barcode: { label: string; digits: string; widths: number[] } | null
}

export type RentPdfBlock = SharedBlock | SlipBlock

/** A page of the invoice: a run of months with the same itemization. */
export interface RentPage {
  /** *Vuokralasku helmikuu–toukokuu 2027*. */
  title: string
  blocks: RentPdfBlock[]
}

/** A PDF as a model: what it says, with no PDF library. */
export interface RentPdf {
  locale: Locale
  fileName: string
  /** `Made 10.1.2027`, shown at the top right of every page. */
  made: string
  /** The Kotivalo logo at the top of every page, as on the year summary's PDF. */
  logo: true
  pages: RentPage[]
  footer: (page: number, pages: number) => string
}

/** A month as `februari 2027` (Finnish and Swedish in lower case, English as is). */
export function monthText(month: string, locale: Locale): string {
  const text = formatMonth(
    Number(month.slice(0, 4)),
    Number(month.slice(5, 7)),
    locale,
  )
  return locale === 'en' ? text : text.toLocaleLowerCase(INTL_LOCALES[locale])
}

const feeName = (
  kind: ChargeKind,
  description: string | null,
  locale: Locale,
): string => {
  switch (kind) {
    case 'water':
      return m.charge_kind_water({}, { locale })
    case 'parking':
      return m.charge_kind_parking({}, { locale })
    case 'sauna':
      return m.charge_kind_sauna({}, { locale })
    case 'other':
      return description ?? m.charge_kind_other({}, { locale })
  }
}

/** A month as its name alone: `helmikuu`, `February`. */
function monthName(month: string, locale: Locale): string {
  const name = formatMonthName(month, locale)
  return locale === 'en' ? name : name.toLocaleLowerCase(INTL_LOCALES[locale])
}

/**
 * A run of months written out: `helmikuu 2027`, `helmikuu–toukokuu 2027`
 * within a year, `marraskuu 2027 – tammikuu 2028` across years.
 */
export function periodText(
  first: string,
  last: string,
  locale: Locale,
): string {
  if (first === last) {
    return monthText(first, locale)
  }
  if (first.slice(0, 4) === last.slice(0, 4)) {
    return `${monthName(first, locale)}–${monthText(last, locale)}`
  }
  return `${monthText(first, locale)} – ${monthText(last, locale)}`
}

/** `16/31 pv`: the days the tenancy runs of the month's. */
const daysText = (days: ProratedDays, locale: Locale): string =>
  m.rent_pdf_days({ runs: String(days.runs), of: String(days.of) }, { locale })

/** A part as a table row: its name, price, quantity and total. */
export function partRow(part: InvoicePart, locale: Locale): string[] {
  const quantity = (count: number): string =>
    part.days === null
      ? String(count)
      : `${String(count)} × ${daysText(part.days, locale)}`
  if (part.type === 'rent') {
    return [
      m.rent_pdf_rent({}, { locale }),
      formatMoney(part.perMonth, locale),
      quantity(1),
      formatMoney(part.amount, locale),
    ]
  }
  return [
    feeName(part.kind, part.description, locale),
    formatMoney(part.perUnit, locale),
    quantity(part.persons ?? 1),
    formatMoney(part.amount, locale),
  ]
}

/**
 * The itemization of a month as a table, price × quantity = total per row,
 * then the amount a month (or the total, for a page of one month).
 */
export function itemization(
  month: InvoiceMonth,
  several: boolean,
  locale: Locale,
): SharedBlock {
  const label = several ? m.rent_pdf_monthly_total : m.rent_pdf_total
  return {
    kind: 'table',
    columns: [
      { align: 'left', width: 0.37 },
      { align: 'right', width: 0.21 },
      { align: 'right', width: 0.21 },
      { align: 'right', width: 0.21 },
    ],
    header: [
      '',
      m.rent_pdf_column_price({}, { locale }),
      m.rent_pdf_column_quantity({}, { locale }),
      m.rent_pdf_column_total({}, { locale }),
    ],
    rows: [
      ...month.parts.map((part) => partRow(part, locale)),
      [label({}, { locale }), '', '', formatMoney(month.total, locale)],
    ],
  }
}

/**
 * The payee and the payer as label and value rows, with the due date of a
 * page of one month or the due dates of a longer one.
 */
export function partiesBlock(
  data: RentInvoiceData,
  locale: Locale,
  dueDates: readonly string[] = [],
): SharedBlock {
  const rows = [
    { label: m.rent_pdf_payee({}, { locale }), value: data.payee.holder },
    {
      label: m.rent_pdf_account({}, { locale }),
      value: groupIban(data.payee.iban),
    },
    { label: m.rent_pdf_payer({}, { locale }), value: payerText(data, locale) },
  ]
  if (dueDates.length > 0) {
    rows.push({
      label:
        dueDates.length === 1
          ? m.rent_pdf_due({}, { locale })
          : m.rent_pdf_due_dates({}, { locale }),
      value: dueDates.map((date) => formatDate(date, locale)).join(', '),
    })
  }
  return { kind: 'pairs', rows }
}

/** The flat's address as lines, below the payer's names. */
function addressLines(data: RentInvoiceData): string {
  const { address } = data
  return `${address.streetAddress}\n${address.postcode} ${address.city}`
}

/** Every tenant's full name, and the flat's address, a line each. */
export function payerText(data: RentInvoiceData, locale: Locale): string {
  return `${tenantNames(data.tenants, locale)}\n${addressLines(data)}`
}

/**
 * The first tenant's full name and *ja muut*, and the flat's address; null with
 * one tenant, whose long name wraps instead.
 */
export function payerShortText(
  data: RentInvoiceData,
  locale: Locale,
): string | null {
  if (data.tenants.length < 2) {
    return null
  }
  const name = m.rent_pdf_payer_others(
    { name: fullName(data.tenants[0]) },
    { locale },
  )
  return `${name}\n${addressLines(data)}`
}

/**
 * The payer to draw in the credit transfer part: every name when the names
 * take one line of the box (`width`, as `measure` measures a text at the box's
 * font), otherwise the shortened one. Pure, so the measuring is a parameter.
 */
export function fittingPayer(
  slip: Pick<SlipBlock, 'payer' | 'payerShort'>,
  width: number,
  measure: (text: string) => number,
): string {
  const [names = ''] = slip.payer.value.split('\n')
  return slip.payerShort !== null && measure(names) > width
    ? slip.payerShort
    : slip.payer.value
}

/**
 * `<word>-2027-02-kuusikuja-3-b-12.pdf` for one month,
 * `<word>-2027-02-2027-05-kuusikuja-3-b-12.pdf` for a period: the word, the
 * months, the flat's address.
 */
export function rentFileName(
  word: string,
  first: string,
  last: string | undefined,
  streetAddress: string,
): string {
  const months =
    last === undefined || last === first ? first : `${first}-${last}`
  return `${[slug(word), months, slug(streetAddress)].filter((p) => p !== '').join('-')}.pdf`
}

/** The footer of every sheet, with the flat's address. */
export function rentFooter(streetAddress: string, locale: Locale) {
  return (page: number, pages: number) =>
    m.rent_pdf_footer(
      { address: streetAddress, page: String(page), pages: String(pages) },
      { locale },
    )
}
