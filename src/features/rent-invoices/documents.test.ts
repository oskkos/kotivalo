import { describe, expect, test } from 'vitest'
import { code128c } from './barcode'
import type { InvoiceMonth, RentInvoiceData } from './invoice-data'
import { invoiceDocument as makeInvoice } from './invoice-document'
import { scheduleDocument as makeSchedule } from './schedule-document'

const aino = (months: InvoiceMonth[]): RentInvoiceData => ({
  ok: true,
  today: '2027-01-10',
  tenantName: 'Aino Koski',
  address: {
    streetAddress: 'Kuusikuja 3 B 12',
    postcode: '00100',
    city: 'Helsinki',
  },
  payee: { iban: 'FI2112345600000785', holder: 'Annika Laine' },
  reference: '482039152',
  months,
})

const february: InvoiceMonth = {
  month: '2027-02',
  dueDate: '2027-02-05',
  total: 94900,
  parts: [
    { type: 'rent', perMonth: 89000, oneOff: false, days: null, amount: 89000 },
    {
      type: 'fee',
      kind: 'water',
      description: null,
      persons: 2,
      perUnit: 2200,
      days: null,
      amount: 4400,
    },
    {
      type: 'fee',
      kind: 'parking',
      description: null,
      persons: null,
      perUnit: 1500,
      days: null,
      amount: 1500,
    },
  ],
}

function invoiceDocument(...args: Parameters<typeof makeInvoice>) {
  const document = makeInvoice(...args)
  if (!document) {
    throw new Error('No invoice')
  }
  return document
}

function scheduleDocument(...args: Parameters<typeof makeSchedule>) {
  const document = makeSchedule(...args)
  if (!document) {
    throw new Error('No schedule')
  }
  return document
}

/** Everything a document says, as lines of text. */
function say(document: ReturnType<typeof invoiceDocument>) {
  return document.blocks.flatMap((block) => {
    switch (block.kind) {
      case 'pairs':
        return block.rows.map((row) => `${row.label}: ${row.value}`)
      case 'table':
        return [...(block.header ?? []), ...block.rows.flat()]
      case 'paragraph':
        return [block.text]
      case 'barcode':
        return ['barcode']
    }
  })
}
const nbsp = (text: string) => text.replaceAll(' ', ' ')

describe('What a rent invoice shows', () => {
  test("The month's parts and total", () => {
    const document = invoiceDocument(aino([february]), '2027-02', 'fi')
    const lines = say(document).map(nbsp)

    expect(lines).toContain('Vuokra')
    expect(lines).toContain('890,00 €')
    expect(lines.some((line) => line.startsWith('Vesimaksu'))).toBe(true)
    expect(lines.some((line) => line.includes('22,00 € × 2'))).toBe(true)
    expect(lines).toContain('44,00 €')
    expect(lines).toContain('Autopaikka')
    expect(lines).toContain('15,00 €')
    expect(lines).toContain('Maksettava yhteensä')
    expect(lines).toContain('949,00 €')
    expect(lines).toContain('Eräpäivä: 5.2.2027')
  })

  test('A one-off rent shows without its note', () => {
    const oneOff = {
      ...february,
      total: 60000,
      parts: [
        {
          type: 'rent' as const,
          perMonth: 60000,
          oneOff: true,
          days: null,
          amount: 60000,
        },
      ],
    }
    const lines = say(invoiceDocument(aino([oneOff]), '2027-02', 'fi')).map(
      nbsp,
    )

    expect(lines).toContain('600,00 €')
    expect(lines.join('\n')).not.toContain('Remontti')
  })

  test('The first month in proportion', () => {
    const march: InvoiceMonth = {
      month: '2027-03',
      dueDate: '2027-03-16',
      total: 48000,
      parts: [
        {
          type: 'rent',
          perMonth: 90000,
          oneOff: false,
          days: { runs: 16, of: 31 },
          amount: 48000,
        },
      ],
    }
    const lines = say(invoiceDocument(aino([march]), '2027-03', 'fi')).map(nbsp)

    expect(lines).toContain('480,00 €')
    expect(lines).toContain('Eräpäivä: 16.3.2027')
  })

  test('The payer and the payee', () => {
    const lines = say(invoiceDocument(aino([february]), '2027-02', 'fi'))

    expect(lines).toContain('Saaja: Annika Laine')
    expect(lines).toContain('Tilinumero: FI21 1234 5600 0007 85')
    expect(lines).toContain(
      'Maksaja: Aino Koski\nKuusikuja 3 B 12\n00100 Helsinki',
    )
  })

  test('The invoice carries the Kotivalo logo', () => {
    expect(invoiceDocument(aino([february]), '2027-02', 'fi').logo).toBe(true)
  })

  test('The reference without an RF form', () => {
    const lines = say(invoiceDocument(aino([february]), '2027-02', 'fi'))

    expect(lines).toContain('Viitenumero: 4820 39152')
    expect(lines.some((line) => line.includes('RF'))).toBe(false)
    expect(lines).toContain(
      'Maksa aina viitenumerolla, niin maksu tunnistetaan.',
    )
  })
})

describe('The virtual barcode and the bank barcode on a rent invoice', () => {
  const digits = '421123456000007850009490000000000000000482039152270205'

  test("The virtual barcode's digits", () => {
    const lines = say(invoiceDocument(aino([february]), '2027-02', 'fi'))

    expect(lines).toContain(`Virtuaaliviivakoodi: ${digits}`)
  })

  test('The bank barcode encodes the same digits', () => {
    const document = invoiceDocument(aino([february]), '2027-02', 'fi')
    const bars = document.blocks.find((block) => block.kind === 'barcode')

    expect(bars).toEqual({ kind: 'barcode', widths: code128c(digits) })
  })

  test('A zero total has no barcode', () => {
    const free = {
      ...february,
      total: 0,
      parts: [
        {
          type: 'rent' as const,
          perMonth: 0,
          oneOff: false,
          days: null,
          amount: 0,
        },
      ],
    }
    const document = invoiceDocument(aino([free]), '2027-02', 'fi')
    const lines = say(document)

    expect(document.blocks.some((block) => block.kind === 'barcode')).toBe(
      false,
    )
    expect(lines.join('\n')).not.toContain('Virtuaaliviivakoodi')
    expect(lines).toContain('Viitenumero: 4820 39152')
  })
})

describe('Downloading a payment schedule', () => {
  const months = ['2027-02', '2027-03', '2027-04', '2027-05', '2027-06'].map(
    (month, i): InvoiceMonth => ({
      month,
      dueDate: `${month}-05`,
      total: i < 4 ? 89000 : 92000,
      parts: [
        {
          type: 'rent',
          perMonth: i < 4 ? 89000 : 92000,
          oneOff: false,
          days: null,
          amount: i < 4 ? 89000 : 92000,
        },
      ],
    }),
  )

  test("A year's schedule", () => {
    const document = scheduleDocument(aino(months), '2027-02', '2027-06', 'fi')
    const table = document.blocks.find((block) => block.kind === 'table')

    expect(
      table?.kind === 'table' ? table.rows.map((r) => r.map(nbsp)) : [],
    ).toEqual([
      ['helmikuu 2027', '5.2.2027', '890,00 €'],
      ['maaliskuu 2027', '5.3.2027', '890,00 €'],
      ['huhtikuu 2027', '5.4.2027', '890,00 €'],
      ['toukokuu 2027', '5.5.2027', '890,00 €'],
      ['kesäkuu 2027', '5.6.2027', '920,00 €'],
    ])
    expect(document.fileName).toBe(
      'maksuaikataulu-2027-02-2027-06-kuusikuja-3-b-12.pdf',
    )
    expect(document.blocks.some((block) => block.kind === 'barcode')).toBe(
      false,
    )
    expect(document.title).toBe('Maksuaikataulu helmikuu 2027–kesäkuu 2027')
  })

  test('A period without a month with rent has no schedule', () => {
    expect(makeSchedule(aino(months), '2030-01', '2030-02', 'fi')).toBeNull()
    expect(makeInvoice(aino(months), '2030-01', 'fi')).toBeNull()
  })
})

describe('The language of a rent invoice', () => {
  test('A Swedish invoice from the Finnish app', () => {
    const document = invoiceDocument(aino([february]), '2027-02', 'sv')

    expect(document.title).toBe('Hyresfaktura februari 2027')
    expect(document.fileName).toBe('hyresfaktura-2027-02-kuusikuja-3-b-12.pdf')
    expect(document.locale).toBe('sv')
    expect(say(document).map(nbsp)).toContain('949,00 €')
  })

  test('An English invoice', () => {
    const document = invoiceDocument(aino([february]), '2027-02', 'en')

    expect(document.title).toBe('Rent invoice February 2027')
    expect(document.fileName).toBe('rent-invoice-2027-02-kuusikuja-3-b-12.pdf')
    expect(say(document).map(nbsp)).toContain('€949.00')
  })
})
