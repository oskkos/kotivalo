import { describe, expect, test } from 'vitest'
import {
  groupReference,
  groupRf,
  mod97,
  referenceOf,
  rfOf,
} from '#/features/rent-invoices/reference'

describe("A tenancy's reference number", () => {
  test('The check digit', () => {
    const reference = referenceOf('48203915')
    expect(reference).toBe('482039152')
    expect(groupReference(reference)).toBe('4820 39152')
    expect(groupRf(rfOf(reference))).toBe('RF59 4820 3915 2')
  })

  test('A check digit of zero', () => {
    const reference = referenceOf('12345678')
    expect(reference).toBe('123456780')
    expect(groupRf(rfOf(reference))).toBe('RF67 1234 5678 0')
  })

  test("the examples of Finance Finland's bank barcode guide", () => {
    // Invoices 1 and 2 of the guide's version 5 test invoices.
    expect(referenceOf('55958224329467')).toBe('559582243294671')
    expect(rfOf('559582243294671')).toBe('RF06559582243294671')
    expect(referenceOf('86851625961989')).toBe('868516259619897')
    expect(rfOf('868516259619897')).toBe('RF09868516259619897')
  })

  test('a reference is built of digits only', () => {
    expect(() => referenceOf('48a03915')).toThrow(RangeError)
  })
})

describe('mod97', () => {
  test('agrees with BigInt on long digit strings', () => {
    const digits = '2112345600000785151800'
    expect(mod97(digits)).toBe(Number(BigInt(digits) % 97n))
  })
})
