import { describe, expect, test } from 'vitest'
import { jsPDF } from 'jspdf'
import { WIDTH } from '#/components/pdf/sheet'
import { code128c } from './barcode'
import { fittingPayer, type RentPage, type RentPdf } from './document'
import type { InvoiceMonth, InvoicePart, RentInvoiceData } from './invoice-data'
import { invoiceDocument as makeInvoice } from './invoice-document'
import { tenantNamed } from '#/test/tenants'

const aino = (months: InvoiceMonth[]): RentInvoiceData => ({
  ok: true,
  today: '2027-01-10',
  tenants: [tenantNamed('Aino Koski')],
  address: {
    streetAddress: 'Kuusikuja 3 B 12',
    postcode: '00100',
    city: 'Helsinki',
  },
  payee: { iban: 'FI2112345600000785', holder: 'Annika Laine' },
  reference: '482039152',
  months,
})

const rent = (
  perMonth: number,
  changes: Partial<Extract<InvoicePart, { type: 'rent' }>> = {},
): InvoicePart => ({
  type: 'rent',
  perMonth,
  oneOff: false,
  days: null,
  amount: perMonth,
  ...changes,
})

const water = (
  changes: Partial<Extract<InvoicePart, { type: 'fee' }>> = {},
): InvoicePart => ({
  type: 'fee',
  kind: 'water',
  description: null,
  persons: 2,
  perUnit: 2200,
  days: null,
  amount: 4400,
  ...changes,
})

const parking: InvoicePart = {
  type: 'fee',
  kind: 'parking',
  description: null,
  persons: null,
  perUnit: 1500,
  days: null,
  amount: 1500,
}

const month = (key: string, parts: InvoicePart[], day = 5): InvoiceMonth => ({
  month: key,
  dueDate: `${key}-${String(day).padStart(2, '0')}`,
  total: parts.reduce((sum, part) => sum + part.amount, 0),
  parts,
})

const february = month('2027-02', [rent(89000), water(), parking])

/** Months `from` to `to` of 2027–2028 with the same parts. */
const run = (keys: string[], parts: InvoicePart[]): InvoiceMonth[] =>
  keys.map((key) => month(key, parts))

const feb2027ToMay = ['2027-02', '2027-03', '2027-04', '2027-05']

function invoiceDocument(...args: Parameters<typeof makeInvoice>): RentPdf {
  const document = makeInvoice(...args)
  if (!document) {
    throw new Error('No invoice')
  }
  return document
}

/** Everything a page says, as lines of text. */
function sayPage(page: RentPage): string[] {
  return page.blocks.flatMap((block) => {
    switch (block.kind) {
      case 'pairs':
        return block.rows.map((row) => `${row.label}: ${row.value}`)
      case 'table':
        return [...(block.header ?? []), ...block.rows.flat()]
      case 'paragraph':
        return [block.text]
      case 'slip':
        return [
          block.account,
          block.payee,
          block.payer,
          block.reference,
          block.due,
          block.amount,
        ].map((field) => `slip ${field.label}: ${field.value}`)
    }
  })
}
const nbsp = (text: string) => text.replaceAll('\u00a0', ' ')
const say = (document: RentPdf) => document.pages.flatMap(sayPage).map(nbsp)
const pageLines = (page: RentPage | undefined) =>
  page ? sayPage(page).map(nbsp) : []

const slipOf = (page: RentPage | undefined) => {
  const slip = page?.blocks.find((block) => block.kind === 'slip')
  if (slip?.kind !== 'slip') {
    throw new Error('No credit transfer part')
  }
  return slip
}

const one = { from: '2027-02', to: '2027-02' }

describe('What a rent invoice shows', () => {
  test("The month's parts and total", () => {
    const document = invoiceDocument(aino([february]), one, 'fi')
    const [page] = document.pages
    const table = page.blocks.find((block) => block.kind === 'table')

    expect(document.pages).toHaveLength(1)
    expect(page.title).toBe('Vuokralasku helmikuu 2027')
    expect(
      table?.kind === 'table' ? table.rows.map((r) => r.map(nbsp)) : [],
    ).toEqual([
      ['Vuokra', '890,00 €', '1', '890,00 €'],
      ['Vesimaksu', '22,00 €', '2', '44,00 €'],
      ['Autopaikka', '15,00 €', '1', '15,00 €'],
      ['Maksettava yhteensä', '', '', '949,00 €'],
    ])
    expect(pageLines(page)).toContain('Eräpäivä: 5.2.2027')
  })

  test('A rent change starts a new page', () => {
    const months = [
      ...run(feb2027ToMay, [rent(89000), water(), parking]),
      ...run(
        [
          '2027-06',
          '2027-07',
          '2027-08',
          '2027-09',
          '2027-10',
          '2027-11',
          '2027-12',
          '2028-01',
        ],
        [rent(92000), water(), parking],
      ),
    ]
    const document = invoiceDocument(
      aino(months),
      { from: '2027-02', to: '2028-01' },
      'fi',
    )
    const [first, second] = document.pages

    expect(document.pages).toHaveLength(2)
    expect(first.title).toBe('Vuokralasku helmikuu–toukokuu 2027')
    expect(pageLines(first)).toContain(
      'Eräpäivät: 5.2.2027, 5.3.2027, 5.4.2027, 5.5.2027',
    )
    expect(pageLines(first)).toContain('949,00 €')
    expect(pageLines(first)).toContain('Maksettava kuukaudessa')
    expect(pageLines(first)).toContain(
      'Seuraavan sivun ensimmäinen kuukausi: kesäkuu 2027.',
    )
    expect(second.title).toBe('Vuokralasku kesäkuu 2027 – tammikuu 2028')
    expect(pageLines(second)).toContain('979,00 €')
    expect(
      pageLines(second).find((line) => line.startsWith('Eräpäivät:')),
    ).toBe(
      'Eräpäivät: 5.6.2027, 5.7.2027, 5.8.2027, 5.9.2027, 5.10.2027, 5.11.2027, 5.12.2027, 5.1.2028',
    )
    expect(pageLines(second).join('\n')).not.toContain('Seuraava sivu')
  })

  test('A one-off rent is a page of its own', () => {
    const oneOff = month('2027-03', [
      rent(60000, { oneOff: true }),
      water(),
      parking,
    ])
    const months = [
      month('2027-02', [rent(89000), water(), parking]),
      oneOff,
      month('2027-04', [rent(89000), water(), parking]),
      month('2027-05', [rent(89000), water(), parking]),
    ]
    const document = invoiceDocument(
      aino(months),
      { from: '2027-02', to: '2027-05' },
      'fi',
    )

    expect(document.pages.map((page) => page.title)).toEqual([
      'Vuokralasku helmikuu 2027',
      'Vuokralasku maaliskuu 2027',
      'Vuokralasku huhtikuu–toukokuu 2027',
    ])
    expect(pageLines(document.pages[1])).toContain('600,00 €')
    expect(say(document).join('\n')).not.toContain('Remontti')
  })

  const sari = (keys: string[], fees: InvoicePart[] = []) => [
    month(
      '2027-03',
      [rent(93000, { days: { runs: 16, of: 31 }, amount: 48000 }), ...fees],
      16,
    ),
    ...run(keys, [rent(93000)]),
  ]

  test('The first month in proportion', () => {
    const document = invoiceDocument(
      aino(sari(['2027-04', '2027-05'])),
      { from: '2027-03', to: '2027-05' },
      'fi',
    )
    const [first, second] = document.pages
    const table = first.blocks.find((block) => block.kind === 'table')

    expect(document.pages).toHaveLength(2)
    expect(first.title).toBe('Vuokralasku maaliskuu 2027')
    expect(
      table?.kind === 'table' ? table.rows.map((r) => r.map(nbsp)) : [],
    ).toContainEqual(['Vuokra', '930,00 €', '1 × 16/31 pv', '480,00 €'])
    expect(pageLines(first)).toContain('Eräpäivä: 16.3.2027')
    expect(second.title).toBe('Vuokralasku huhtikuu–toukokuu 2027')
    expect(pageLines(second)).toContain('930,00 €')
  })

  test('A fee in the first month in proportion', () => {
    const fee = water({ days: { runs: 16, of: 31 }, amount: 2271 })
    const document = invoiceDocument(
      aino(sari([], [fee])),
      { from: '2027-03', to: '2027-03' },
      'fi',
    )
    const table = document.pages[0]?.blocks.find(
      (block) => block.kind === 'table',
    )

    expect(
      table?.kind === 'table' ? table.rows.map((r) => r.map(nbsp)) : [],
    ).toContainEqual(['Vesimaksu', '22,00 €', '2 × 16/31 pv', '22,71 €'])
  })

  test('The payer and the payee', () => {
    const document = invoiceDocument(
      aino(run(feb2027ToMay, [rent(89000), water(), parking])),
      { from: '2027-02', to: '2027-05' },
      'fi',
    )
    const lines = say(document)

    expect(lines).toContain('Saaja: Annika Laine')
    expect(lines).toContain('Tilinumero: FI21 1234 5600 0007 85')
    expect(lines).toContain(
      'Maksaja: Aino Koski\nKuusikuja 3 B 12\n00100 Helsinki',
    )
  })

  test('The invoice carries the Kotivalo logo', () => {
    expect(invoiceDocument(aino([february]), one, 'fi').logo).toBe(true)
  })

  test('The reference without an RF form', () => {
    const lines = say(invoiceDocument(aino([february]), one, 'fi'))

    expect(lines).toContain('Viitenumero: 4820 39152')
    expect(lines.some((line) => line.includes('RF'))).toBe(false)
    expect(lines).toContain(
      'Maksa aina viitenumerolla, niin maksu tunnistetaan.',
    )
  })

  test('A period without a month with rent has no invoice', () => {
    expect(
      makeInvoice(aino([february]), { from: '2030-01', to: '2030-02' }, 'fi'),
    ).toBeNull()
  })
})

describe('The credit transfer part of a rent invoice', () => {
  test('A page of one month', () => {
    const slip = slipOf(invoiceDocument(aino([february]), one, 'fi').pages[0])

    expect(slip.account.value).toBe('FI21 1234 5600 0007 85')
    expect(slip.payee.value).toBe('Annika Laine')
    expect(slip.payer.value).toBe(
      'Aino Koski\nKuusikuja 3 B 12\n00100 Helsinki',
    )
    expect(slip.reference.value).toBe('4820 39152')
    expect(slip.due.value).toBe('5.2.2027')
    expect(nbsp(slip.amount.value)).toBe('949,00 €')
  })

  test('A page of several months', () => {
    const slip = slipOf(
      invoiceDocument(
        aino(run(feb2027ToMay, [rent(89000), water(), parking])),
        { from: '2027-02', to: '2027-05' },
        'fi',
      ).pages[0],
    )

    expect(nbsp(slip.amount.value)).toBe('949,00 €')
    expect(slip.due.value).toBe('Eräpäivät yllä')
  })

  const couple: RentInvoiceData = {
    ...aino([february]),
    tenants: [tenantNamed('Aino Koski'), tenantNamed('Mikko Lehtinen')],
  }
  const four: RentInvoiceData = {
    ...aino([february]),
    tenants: [
      tenantNamed('Aino Koski'),
      tenantNamed('Mikko Lehtinen'),
      tenantNamed('Maria-Elisabeth Lindström-Virtanen'),
      tenantNamed('Pekka Virtanen'),
    ],
  }
  // The payer's box inner width and font in `rent-render.ts`.
  const inner = WIDTH - WIDTH * 0.4 - 8 - 8
  const measure = (text: string) => {
    const pdf = new jsPDF({ unit: 'pt', format: 'a4' })
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(9.5)
    return pdf.getTextWidth(text)
  }
  const payerIn = (data: RentInvoiceData) => {
    const document = invoiceDocument(data, one, 'fi')
    const slip = slipOf(document.pages[0])
    return {
      slip,
      upper: pageLines(document.pages[0]).find((line) =>
        line.startsWith('Maksaja:'),
      ),
      drawn: fittingPayer(slip, inner, measure),
    }
  }

  test('Two payers fit on the credit transfer part', () => {
    const { upper, drawn } = payerIn(couple)
    expect(upper).toBe(
      'Maksaja: Aino Koski ja Mikko Lehtinen\nKuusikuja 3 B 12\n00100 Helsinki',
    )
    expect(drawn).toBe(
      'Aino Koski ja Mikko Lehtinen\nKuusikuja 3 B 12\n00100 Helsinki',
    )
  })

  test("Payers that don't fit are shortened", () => {
    const { upper, drawn, slip } = payerIn(four)
    expect(upper).toContain(
      'Aino Koski, Mikko Lehtinen, Maria-Elisabeth Lindström-Virtanen ja Pekka Virtanen',
    )
    expect(slip.payer.value).toContain('Pekka Virtanen')
    expect(drawn).toBe('Aino Koski ja muut\nKuusikuja 3 B 12\n00100 Helsinki')
  })

  test('one tenant has nothing to shorten', () => {
    const { slip } = payerIn(aino([february]))
    expect(slip.payerShort).toBeNull()
    expect(fittingPayer(slip, 1, measure)).toBe(slip.payer.value)
  })

  test('the shortened payer follows the PDF’s language', () => {
    const slip = slipOf(invoiceDocument(four, one, 'sv').pages[0])
    expect(slip.payerShort).toBe(
      'Aino Koski m.fl.\nKuusikuja 3 B 12\n00100 Helsinki',
    )
    const english = slipOf(invoiceDocument(four, one, 'en').pages[0])
    expect(english.payerShort).toContain('Aino Koski and others')
  })
})

describe('The virtual barcode and the bank barcode on a rent invoice', () => {
  const digits = '421123456000007850009490000000000000000482039152270205'
  const several = () =>
    invoiceDocument(
      aino(run(feb2027ToMay, [rent(89000), water(), parking])),
      { from: '2027-02', to: '2027-05' },
      'fi',
    )

  test("The virtual barcode's digits", () => {
    const slip = slipOf(invoiceDocument(aino([february]), one, 'fi').pages[0])

    expect(slip.barcode?.digits).toBe(digits)
    expect(slip.barcode?.label).toBe('Virtuaaliviivakoodi')
  })

  test('A page of several months has no due date in the barcode', () => {
    expect(slipOf(several().pages[0]).barcode?.digits).toBe(
      '421123456000007850009490000000000000000482039152000000',
    )
  })

  test('The bank barcode encodes the same digits', () => {
    const slip = slipOf(invoiceDocument(aino([february]), one, 'fi').pages[0])

    expect(slip.barcode?.widths).toEqual(code128c(digits))
  })

  test('A zero total has no barcode', () => {
    const free = month('2027-02', [rent(0)])
    const document = invoiceDocument(aino([free]), one, 'fi')

    expect(slipOf(document.pages[0]).barcode).toBeNull()
    expect(say(document)).toContain('Viitenumero: 4820 39152')
    expect(say(document).join('\n')).not.toContain('Virtuaaliviivakoodi')
  })
})

describe('The language of a rent invoice', () => {
  test('A Swedish invoice from the Finnish app', () => {
    const document = invoiceDocument(aino([february]), one, 'sv')

    expect(document.pages[0]?.title).toBe('Hyresfaktura februari 2027')
    expect(document.fileName).toBe('hyresfaktura-2027-02-kuusikuja-3-b-12.pdf')
    expect(document.locale).toBe('sv')
    expect(say(document)).toContain('949,00 €')
    expect(say(document)).toContain('Förfallodag: 5.2.2027')
  })

  test('The file of a period', () => {
    const document = invoiceDocument(
      aino(run(feb2027ToMay, [rent(89000)])),
      { from: '2027-02', to: '2027-05' },
      'en',
    )

    expect(document.fileName).toBe(
      'rent-invoice-2027-02-2027-05-kuusikuja-3-b-12.pdf',
    )
    expect(document.pages[0]?.title).toBe('Rent invoice February–May 2027')
  })
})
