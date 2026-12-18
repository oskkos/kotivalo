// The pages of a rent invoice (openspec: rent-invoices, "What a rent
// invoice shows"): the period's months split into runs of consecutive months
// with the same itemization, one page each. Pure.
import { addMonths } from '#/lib/dates'
import type { InvoiceMonth, InvoicePart } from './invoice-data'

/** Every field a page prints of a part: two months with the same key share a page. */
function partKey(part: InvoicePart): unknown[] {
  return part.type === 'rent'
    ? [
        'rent',
        part.perMonth,
        part.oneOff,
        part.days?.runs ?? null,
        part.days?.of ?? null,
        part.amount,
      ]
    : [
        'fee',
        part.kind,
        part.description,
        part.perUnit,
        part.persons,
        part.days?.runs ?? null,
        part.days?.of ?? null,
        part.amount,
      ]
}

const keyOf = (month: InvoiceMonth): string =>
  JSON.stringify(month.parts.map(partKey))

/**
 * The months in runs of consecutive calendar months whose itemization is the
 * same. A gap (a month with no expected rent is not in `months`) or any
 * difference in a printed field starts a new run.
 */
export function invoicePages(
  months: readonly InvoiceMonth[],
): InvoiceMonth[][] {
  const pages: InvoiceMonth[][] = []
  for (const month of months) {
    const page = pages.at(-1)
    const previous = page?.at(-1)
    if (
      page &&
      previous &&
      month.month === addMonths(previous.month, 1) &&
      keyOf(month) === keyOf(previous)
    ) {
      page.push(month)
    } else {
      pages.push([month])
    }
  }
  return pages
}
