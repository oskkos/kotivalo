import { describe, expect, test } from 'vitest'
import { count, csvTable, euros, percent, tenths } from './csv'

const bytes = (text: string) => [...new TextEncoder().encode(text)]

describe("The data export's spreadsheet format", () => {
  test('A Finnish amount and date', () => {
    const text = csvTable(
      ['Päivä', 'Summa'],
      [['2026-03-05', euros(123456, 'fi')]],
      'fi',
    )
    expect(text).toContain('2026-03-05;1234,56')
    expect(text).toContain('Päivä;Summa')
  })

  test('An English amount', () => {
    const text = csvTable(
      ['Date', 'Amount', 'Category'],
      [['2026-03-05', euros(123456, 'en'), 'Insurance']],
      'en',
    )
    expect(text).toContain('2026-03-05,1234.56,Insurance')
  })

  test('A note with the separator and quotes', () => {
    const text = csvTable(['Note'], [['Lasku 12; "kiireellinen"']], 'fi')
    expect(text).toContain('"Lasku 12; ""kiireellinen"""')
  })

  test('A note that looks like a formula', () => {
    const text = csvTable(['Note'], [['=HYPERLINK("x")']], 'fi')
    expect(text).toContain(`'=HYPERLINK`)
    for (const start of ['+1', '-1', '@x', '  =1+1', '\t=1', '\r=1']) {
      expect(csvTable(['Note'], [[start]], 'fi')).toContain(`'${start}`)
    }
    for (const safe of ['a=b', 'Lasku -5', '2026-01-01']) {
      expect(csvTable(['Note'], [[safe]], 'fi')).not.toContain(`'${safe}`)
    }
  })

  test('The byte order mark', () => {
    for (const locale of ['fi', 'sv', 'en'] as const) {
      const text = csvTable(['A', 'B'], [['x', 'y']], locale)
      expect(bytes(text).slice(0, 3)).toEqual([0xef, 0xbb, 0xbf])
      expect(text.replaceAll('\r\n', '')).not.toContain('\n')
      expect(text.split('\r\n')).toHaveLength(3)
    }
  })

  test('Swedish uses the Finnish separator', () => {
    expect(csvTable(['A', 'B'], [['x', euros(150, 'sv')]], 'sv')).toContain(
      'x;1,50',
    )
  })

  test('An empty field is written as nothing', () => {
    expect(csvTable(['A', 'B', 'C'], [['x', null, 'z']], 'fi')).toContain(
      'x;;z',
    )
  })

  test('A negative amount is a number, not a formula', () => {
    const text = csvTable(['Amount'], [[euros(-1250, 'fi')]], 'fi')
    expect(text).toContain('\r\n-12,50\r\n')
    expect(text).not.toContain("'-12,50")
  })

  test('A comma is only quoted in English, a semicolon only in Finnish', () => {
    expect(csvTable(['A'], [['a, b']], 'fi')).toContain('\r\na, b\r\n')
    expect(csvTable(['A'], [['a, b']], 'en')).toContain('\r\n"a, b"\r\n')
    expect(csvTable(['A'], [['a; b']], 'en')).toContain('\r\na; b\r\n')
  })

  test('A line break is quoted', () => {
    expect(csvTable(['A'], [['a\nb']], 'fi')).toContain('"a\nb"')
  })

  test('A share of 33,33 % and whole and half shares', () => {
    expect(percent(3333, 'fi')).toEqual({ number: '33,33' })
    expect(percent(3333, 'en')).toEqual({ number: '33.33' })
    expect(percent(5000, 'fi')).toEqual({ number: '50' })
    expect(percent(2550, 'fi')).toEqual({ number: '25,5' })
    expect(percent(10000, 'fi')).toEqual({ number: '100' })
    expect(percent(5, 'fi')).toEqual({ number: '0,05' })
  })

  test('Amounts keep two decimals and no thousands separator', () => {
    expect(euros(0, 'fi')).toEqual({ number: '0,00' })
    expect(euros(5, 'fi')).toEqual({ number: '0,05' })
    expect(euros(100000000, 'en')).toEqual({ number: '1000000.00' })
    expect(euros(-5, 'en')).toEqual({ number: '-0.05' })
  })

  test('Counts and floor areas', () => {
    expect(count(3)).toEqual({ number: '3' })
    expect(tenths(485, 'fi')).toEqual({ number: '48,5' })
    expect(tenths(480, 'en')).toEqual({ number: '48' })
  })
})
