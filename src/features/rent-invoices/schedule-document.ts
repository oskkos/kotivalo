// A payment schedule as a document model (openspec: rent-invoices,
// "Downloading a payment schedule"). Pure, like the invoice's.
import { formatDate, formatMoney } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'
import {
  monthText,
  partiesBlock,
  rentFileName,
  rentFooter,
  type RentPdf,
} from './document'
import { groupReference } from './reference'
import type { RentInvoiceData } from './invoice-data'

/** `februari 2027–maj 2027`-style text of a period, from the months' own texts. */
function periodText(from: string, to: string, locale: Locale): string {
  return from === to
    ? monthText(from, locale)
    : `${monthText(from, locale)}–${monthText(to, locale)}`
}

/**
 * The schedule of the months from `from` to `to` (`YYYY-MM`) with an expected
 * rent, in `locale`; null when none of them has.
 */
export function scheduleDocument(
  data: RentInvoiceData,
  from: string,
  to: string,
  locale: Locale,
): RentPdf | null {
  const months = data.months.filter(
    (offered) => offered.month >= from && offered.month <= to,
  )
  const first = months.at(0)
  const last = months.at(-1)
  if (!first || !last) {
    return null
  }
  const text = (
    message: (params: object, options: { locale: Locale }) => string,
  ) => message({}, { locale })
  return {
    locale,
    fileName: rentFileName(
      text(m.rent_pdf_file_schedule),
      first.month,
      last.month,
      data.address.streetAddress,
    ),
    made: m.rent_pdf_made({ date: formatDate(data.today, locale) }, { locale }),
    logo: true,
    pages: [
      {
        title: m.rent_pdf_schedule_title(
          { period: periodText(first.month, last.month, locale) },
          { locale },
        ),
        blocks: [
          partiesBlock(data, locale),
          {
            kind: 'pairs',
            rows: [
              {
                label: text(m.rent_pdf_reference),
                value: groupReference(data.reference),
              },
            ],
          },
          {
            kind: 'table',
            columns: [
              { align: 'left', width: 0.4 },
              { align: 'left', width: 0.3 },
              { align: 'right', width: 0.3 },
            ],
            header: [
              text(m.rent_pdf_column_month),
              text(m.rent_pdf_column_due),
              text(m.rent_pdf_column_amount),
            ],
            rows: months.map((month) => [
              monthText(month.month, locale),
              formatDate(month.dueDate, locale),
              formatMoney(month.total, locale),
            ]),
          },
          {
            kind: 'paragraph',
            text: text(m.rent_pdf_pay_with_reference),
            muted: true,
          },
        ],
      },
    ],
    footer: rentFooter(data.address.streetAddress, locale),
  }
}
