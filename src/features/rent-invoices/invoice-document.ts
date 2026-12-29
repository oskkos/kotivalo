// A rent invoice as a document model (openspec: rent-invoices, "What a rent
// invoice shows", "The credit transfer part of a rent invoice", "The virtual
// barcode and the bank barcode on a rent invoice"): a page for each run of
// months with the same itemization. Pure and knows no PDF library, so Vitest
// can check what the PDF says; the renderer only draws it.
import { formatDate, formatMoney } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'
import { code128c, virtualBarcode } from './barcode'
import {
  itemization,
  monthText,
  partiesBlock,
  payerShortText,
  payerText,
  periodText,
  rentFileName,
  rentFooter,
  type RentPage,
  type RentPdf,
  type RentPdfBlock,
  type SlipBlock,
} from './document'
import { groupIban } from './iban'
import type { InvoiceMonth, RentInvoiceData } from './invoice-data'
import { invoicePages } from './pages'
import { groupReference } from './reference'

const text = (
  message: (params: object, options: { locale: Locale }) => string,
  locale: Locale,
) => message({}, { locale })

/** The credit transfer part of a page: one month, or several with the due dates above. */
function slipOf(
  data: RentInvoiceData,
  page: readonly InvoiceMonth[],
  locale: Locale,
): SlipBlock {
  const first = page.at(0)
  if (!first) {
    throw new Error('A page has at least one month')
  }
  const several = page.length > 1
  const digits = virtualBarcode({
    iban: data.payee.iban,
    cents: first.total,
    reference: data.reference,
    dueDate: several ? null : first.dueDate,
  })
  return {
    kind: 'slip',
    account: {
      label: text(m.rent_pdf_slip_account, locale),
      value: groupIban(data.payee.iban),
    },
    payee: { label: text(m.rent_pdf_payee, locale), value: data.payee.holder },
    payer: {
      label: text(m.rent_pdf_payer, locale),
      value: payerText(data, locale),
    },
    payerShort: payerShortText(data, locale),
    reference: {
      label: text(m.rent_pdf_reference, locale),
      value: groupReference(data.reference),
    },
    due: {
      label: text(m.rent_pdf_due, locale),
      value: several
        ? text(m.rent_pdf_due_dates_above, locale)
        : formatDate(first.dueDate, locale),
    },
    amount: {
      label: text(m.rent_pdf_slip_amount, locale),
      value: formatMoney(first.total, locale),
    },
    barcode:
      digits === null
        ? null
        : {
            label: text(m.rent_pdf_virtual_barcode, locale),
            digits,
            widths: code128c(digits),
          },
  }
}

function pageOf(
  data: RentInvoiceData,
  page: readonly InvoiceMonth[],
  next: readonly InvoiceMonth[] | undefined,
  locale: Locale,
): RentPage {
  const first = page.at(0)
  const last = page.at(-1)
  if (!first || !last) {
    throw new Error('A page has at least one month')
  }
  const slip = slipOf(data, page, locale)
  const blocks: RentPdfBlock[] = [
    partiesBlock(
      data,
      locale,
      page.map((month) => month.dueDate),
    ),
    itemization(first, page.length > 1, locale),
    {
      kind: 'pairs',
      rows: [
        {
          label: text(m.rent_pdf_reference, locale),
          value: groupReference(data.reference),
        },
      ],
    },
    {
      kind: 'paragraph',
      text: text(m.rent_pdf_pay_with_reference, locale),
      muted: true,
    },
  ]
  const nextFirst = next?.[0]
  if (nextFirst) {
    blocks.push({
      kind: 'paragraph',
      text: m.rent_pdf_next_page(
        { month: monthText(nextFirst.month, locale) },
        { locale },
      ),
    })
  }
  if (slip.barcode === null) {
    blocks.push({
      kind: 'paragraph',
      text: text(m.rent_pdf_no_barcode, locale),
      muted: true,
    })
  }
  blocks.push(slip)
  return {
    title: m.rent_pdf_invoice_title(
      { period: periodText(first.month, last.month, locale) },
      { locale },
    ),
    blocks,
  }
}

/**
 * The invoice of the months from `period.from` to `period.to` (`YYYY-MM`)
 * with an expected rent, made on `data.today`, in `locale`; null when none of
 * them has.
 */
export function invoiceDocument(
  data: RentInvoiceData,
  period: { from: string; to: string },
  locale: Locale,
): RentPdf | null {
  const months = data.months.filter(
    (offered) => offered.month >= period.from && offered.month <= period.to,
  )
  const first = months.at(0)
  const last = months.at(-1)
  if (!first || !last) {
    return null
  }
  const pages = invoicePages(months)
  return {
    locale,
    fileName: rentFileName(
      text(m.rent_pdf_file_invoice, locale),
      first.month,
      last.month,
      data.address.streetAddress,
    ),
    made: m.rent_pdf_made({ date: formatDate(data.today, locale) }, { locale }),
    logo: true,
    pages: pages.map((page, i) => pageOf(data, page, pages[i + 1], locale)),
    footer: rentFooter(data.address.streetAddress, locale),
  }
}
