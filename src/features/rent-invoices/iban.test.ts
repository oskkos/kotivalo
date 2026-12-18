import { describe, expect, test } from 'vitest'
import { groupIban, parseIban } from '#/features/rent-invoices/iban'

describe("Setting a tenancy's rent account", () => {
  test('A mistyped IBAN is refused', () => {
    expect(parseIban('FI21 1234 5600 0007 86')).toEqual({
      ok: false,
      reason: 'iban_invalid',
    })
  })

  test('A foreign IBAN is refused', () => {
    expect(parseIban('SE45 5000 0000 0583 9825 7466')).toEqual({
      ok: false,
      reason: 'iban_invalid',
    })
  })

  test('an IBAN with spaces and lower case is stored without them', () => {
    expect(parseIban('fi21 1234 5600 0007 85')).toEqual({
      ok: true,
      iban: 'FI2112345600000785',
    })
    expect(parseIban('FI4950009420028730')).toEqual({
      ok: true,
      iban: 'FI4950009420028730',
    })
  })

  test('the accounts of the barcode guide pass', () => {
    for (const iban of [
      'FI7944052020036082',
      'FI5810171000000122',
      'FI0250004640001302',
    ]) {
      expect(parseIban(iban).ok).toBe(true)
    }
  })

  test('a wrong length is refused', () => {
    expect(parseIban('FI211234560000078').ok).toBe(false)
    expect(parseIban('FI21123456000007855').ok).toBe(false)
    expect(parseIban('').ok).toBe(false)
  })

  test('the IBAN reads in groups of four', () => {
    expect(groupIban('FI2112345600000785')).toBe('FI21 1234 5600 0007 85')
  })
})
