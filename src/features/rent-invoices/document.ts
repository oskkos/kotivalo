// What the rent invoice and the payment schedule share (openspec:
// rent-invoices, "What a rent invoice shows", "The language of a rent
// invoice"): the model of a PDF, the payee and payer lines and the month's
// texts, all in the language the user chose, whatever the app's. Pure.
import type { SharedBlock } from '#/components/pdf/types'
import { slug } from '#/features/year-summary/pdf-file-name'
import {
  formatDate,
  formatMonth,
  formatMoney,
  INTL_LOCALES,
} from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'
import type { ChargeKind } from '#/server/db/schema'
import { groupIban } from './iban'
import type { InvoiceMonth, InvoicePart, RentInvoiceData } from './invoice-data'

/** The Code 128 barcode's widths in modules, to draw as bars. */
export interface BarcodeBlock {
  kind: 'barcode'
  widths: number[]
}

export type RentPdfBlock = SharedBlock | BarcodeBlock

/** A PDF as a model: what it says, with no PDF library. */
export interface RentPdf {
  locale: Locale
  fileName: string
  /** The page's title. */
  title: string
  /** `Made 10.1.2027`, shown at the top right. */
  made: string
  /** The Kotivalo logo at the top, as on the year summary's PDF. */
  logo: true
  blocks: RentPdfBlock[]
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

/** A part as a table row: its name, with `22,00 € × 2` under a per-occupant fee, and its amount. */
export function partRow(part: InvoicePart, locale: Locale): string[] {
  if (part.type === 'rent') {
    return [m.rent_pdf_rent({}, { locale }), formatMoney(part.amount, locale)]
  }
  const name = feeName(part.kind, part.description, locale)
  const detail =
    part.persons === null
      ? ''
      : `\n${m.rent_pdf_fee_per_person(
          {
            amount: formatMoney(part.perUnit, locale),
            persons: String(part.persons),
          },
          { locale },
        )}`
  return [`${name}${detail}`, formatMoney(part.amount, locale)]
}

/** The month's parts and its total as a table, the total last. */
export function monthTable(month: InvoiceMonth, locale: Locale): SharedBlock {
  return {
    kind: 'table',
    columns: [
      { align: 'left', width: 0.7, stacked: true },
      { align: 'right', width: 0.3 },
    ],
    rows: [
      ...month.parts.map((part) => partRow(part, locale)),
      [m.rent_pdf_total({}, { locale }), formatMoney(month.total, locale)],
    ],
  }
}

/** The payee and the payer as label and value rows, with the due date when there is one. */
export function partiesBlock(
  data: RentInvoiceData,
  locale: Locale,
  dueDate?: string,
): SharedBlock {
  const { address } = data
  const rows = [
    { label: m.rent_pdf_payee({}, { locale }), value: data.payee.holder },
    {
      label: m.rent_pdf_account({}, { locale }),
      value: groupIban(data.payee.iban),
    },
    {
      label: m.rent_pdf_payer({}, { locale }),
      value: `${data.tenantName}\n${address.streetAddress}\n${address.postcode} ${address.city}`,
    },
  ]
  if (dueDate !== undefined) {
    rows.push({
      label: m.rent_pdf_due({}, { locale }),
      value: formatDate(dueDate, locale),
    })
  }
  return { kind: 'pairs', rows }
}

/** `<word>-2027-02-kuusikuja-3-b-12.pdf`: the word, the months, the flat's address. */
export function rentFileName(
  word: string,
  months: string,
  streetAddress: string,
): string {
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
