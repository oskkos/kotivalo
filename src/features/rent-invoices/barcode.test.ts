import { describe, expect, test } from 'vitest'
import {
  CODE128_PATTERNS,
  code128c,
  code128cValues,
  virtualBarcode,
} from '#/features/rent-invoices/barcode'

const DIGITS = '421123456000007850009490000000000000000482039152270205'

describe('The virtual barcode and the bank barcode on a rent invoice', () => {
  test("The virtual barcode's digits", () => {
    expect(
      virtualBarcode({
        iban: 'FI2112345600000785',
        cents: 94900,
        reference: '482039152',
        dueDate: '2027-02-05',
      }),
    ).toBe(DIGITS)
    expect(DIGITS).toHaveLength(54)
  })

  test('A page of several months has no due date in the barcode', () => {
    const digits = virtualBarcode({
      iban: 'FI2112345600000785',
      cents: 94900,
      reference: '482039152',
      dueDate: null,
    })
    expect(digits).toBe(
      '421123456000007850009490000000000000000482039152000000',
    )
    expect(digits).toHaveLength(54)
  })

  test('The bank barcode encodes the same digits', () => {
    const values = code128cValues(DIGITS)
    expect(values).toHaveLength(29)
    expect(values.slice(0, 4)).toEqual([105, 42, 11, 23])
    expect(values.slice(-2, -1)).toEqual([5])
    const weighted =
      105 + values.slice(1, -1).reduce((s, v, i) => s + v * (i + 1), 0)
    expect(values.at(-1)).toBe(weighted % 103)
    // 29 characters of 11 modules and the stop character of 13.
    const widths = code128c(DIGITS)
    expect(widths.reduce((a, b) => a + b, 0)).toBe(29 * 11 + 13)
    expect(widths.slice(0, 6).join('')).toBe('211232')
    expect(widths.slice(-7).join('')).toBe('2331112')
  })

  test('A zero total has no barcode', () => {
    const input = {
      iban: 'FI2112345600000785',
      reference: '482039152',
      dueDate: '2027-02-05',
    }
    expect(virtualBarcode({ ...input, cents: 0 })).toBeNull()
    expect(virtualBarcode({ ...input, cents: 100_000_000 })).toBeNull()
    expect(virtualBarcode({ ...input, cents: 99_999_999 })).toMatch(
      /^4211234560000078599999999000/,
    )
  })

  // The guide's version 4 invoice 2: Nordea FI58 1017 1000 0001 22, 482,99 €,
  // reference 55958 22432 94671, due 31.1.2012, check character 55.
  test("the barcode guide's test invoice", () => {
    const digits = virtualBarcode({
      iban: 'FI5810171000000122',
      cents: 48299,
      reference: '559582243294671',
      dueDate: '2012-01-31',
    })
    expect(digits).toBe(
      '458101710000001220004829900000000559582243294671120131',
    )
    const values = code128cValues(digits ?? '')
    expect(values[0]).toBe(105)
    expect(values.at(-1)).toBe(55)
  })

  test("Code 128's patterns are well formed", () => {
    expect(CODE128_PATTERNS).toHaveLength(107)
    expect(new Set(CODE128_PATTERNS).size).toBe(107)
    for (const [value, pattern] of CODE128_PATTERNS.entries()) {
      const widths = pattern.split('').map(Number)
      const total = widths.reduce((a, b) => a + b, 0)
      const bars = widths
        .filter((_, i) => i % 2 === 0)
        .reduce((a, b) => a + b, 0)
      // 11 modules in 3 bars and 3 spaces, 13 in the stop character's 4 and 3;
      // the bars always have an even number of modules.
      expect([value === 106 ? 13 : 11, total]).toEqual([total, total])
      expect(bars % 2).toBe(0)
    }
  })

  test('an odd number of digits is refused', () => {
    expect(() => code128c('123')).toThrow(RangeError)
  })
})
