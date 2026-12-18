// A month's rent invoice as a document model (openspec: rent-invoices, "What
// a rent invoice shows", "The virtual barcode and the bank barcode on a rent
// invoice"). Pure and knows no PDF library, so Vitest can check what the PDF
// says; the renderer only draws it.
import { formatDate } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'
import { code128c, virtualBarcode } from './barcode'
import {
  monthTable,
  monthText,
  partiesBlock,
  rentFileName,
  rentFooter,
  type RentPdf,
  type RentPdfBlock,
} from './document'
import { groupReference, groupRf } from './reference'
import { rfOf } from './reference'
import type { RentInvoiceData } from './invoice-data'

/**
 * The invoice of `month` (`YYYY-MM`), made on `data.today`, in `locale`; null
 * when the tenancy has no rent that month.
 */
export function invoiceDocument(
  data: RentInvoiceData,
  month: string,
  locale: Locale,
): RentPdf | null {
  const invoiceMonth = data.months.find((offered) => offered.month === month)
  if (!invoiceMonth) {
    return null
  }
  const text = (
    message: (params: object, options: { locale: Locale }) => string,
  ) => message({}, { locale })
  const digits = virtualBarcode({
    iban: data.payee.iban,
    cents: invoiceMonth.total,
    reference: data.reference,
    dueDate: invoiceMonth.dueDate,
  })
  const blocks: RentPdfBlock[] = [
    partiesBlock(data, locale, invoiceMonth.dueDate),
    monthTable(invoiceMonth, locale),
    {
      kind: 'pairs',
      rows: [
        {
          label: text(m.rent_pdf_reference),
          value: groupReference(data.reference),
        },
        { label: text(m.rent_pdf_rf), value: groupRf(rfOf(data.reference)) },
      ],
    },
    {
      kind: 'paragraph',
      text: text(m.rent_pdf_pay_with_reference),
      muted: true,
    },
  ]
  if (digits === null) {
    blocks.push({
      kind: 'paragraph',
      text: text(m.rent_pdf_no_barcode),
      muted: true,
    })
  } else {
    blocks.push(
      {
        kind: 'pairs',
        rows: [{ label: text(m.rent_pdf_virtual_barcode), value: digits }],
      },
      { kind: 'barcode', widths: code128c(digits) },
    )
  }
  return {
    locale,
    fileName: rentFileName(
      text(m.rent_pdf_file_invoice),
      month,
      data.address.streetAddress,
    ),
    title: m.rent_pdf_invoice_title(
      { month: monthText(month, locale) },
      { locale },
    ),
    made: m.rent_pdf_made({ date: formatDate(data.today, locale) }, { locale }),
    logo: true,
    blocks,
    footer: rentFooter(data.address.streetAddress, locale),
  }
}
