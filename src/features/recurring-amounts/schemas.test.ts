import { describe, expect, test } from 'vitest'
import {
  addFinancingChargeInput,
  monthExceptionNote,
  removeChargeExceptionInput,
  setChargeExceptionInput,
  typedMonth,
  financingChargeName,
  setAmountInput,
  setTreatmentInput,
  treatmentSearch,
  typedAmount,
} from './schemas'

const amount = (text: string) => typedAmount.safeParse(text)

describe('Charges are recorded as monthly periods', () => {
  test('An invalid amount is refused', () => {
    for (const text of ['-5', '100000', '12,345', '', 'abc']) {
      const result = amount(text)
      expect(result.success).toBe(false)
      expect(result.error?.issues[0]?.message).toBe('amount_invalid')
    }
  })
})

describe('typed amounts', () => {
  test('euros with a comma or a point become cents', () => {
    expect(amount('214').data).toBe(21400)
    expect(amount('214,5').data).toBe(21450)
    expect(amount('1 214.50').data).toBe(121450)
    expect(amount('0').data).toBe(0)
    expect(amount('99999,99').data).toBe(9999999)
  })
})

describe('start dates', () => {
  test('the first of a month is accepted, other days are not', () => {
    const base = {
      propertyId: 'flat',
      kind: 'maintenance_charge',
      amount: '214',
    }
    expect(
      setAmountInput.safeParse({ ...base, from: '1.3.2025' }).data,
    ).toEqual({
      propertyId: 'flat',
      kind: 'maintenance_charge',
      amount: 21400,
      from: '2025-03-01',
    })
    expect(
      setAmountInput.safeParse({ ...base, from: '15.3.2025' }).error?.issues[0]
        ?.message,
    ).toBe('amount_date_not_month_start')
    expect(
      setTreatmentInput.safeParse({
        propertyId: 'flat',
        treatment: 'capitalised',
        from: '2.3.2025',
      }).error?.issues[0]?.message,
    ).toBe('amount_date_not_month_start')
  })
})

describe('Adding a financing charge', () => {
  test('A financing charge needs a name', () => {
    for (const name of ['', '  ']) {
      expect(
        addFinancingChargeInput.safeParse({
          propertyId: 'flat',
          name,
          amount: '42',
          from: '1.1.2026',
        }).error?.issues[0]?.message,
      ).toBe('financing_charge_name_required')
    }
  })
})

describe('financing charge names', () => {
  test('a name is trimmed and at most 60 characters', () => {
    expect(financingChargeName.parse('  Julkisivu ')).toBe('Julkisivu')
    expect(financingChargeName.safeParse('x'.repeat(60)).success).toBe(true)
    expect(
      financingChargeName.safeParse('x'.repeat(61)).error?.issues[0]?.message,
    ).toBe('financing_charge_name_too_long')
  })

  test('a charge id goes with a financing charge, and only with one', () => {
    const base = { propertyId: 'flat', amount: '42', from: '1.1.2026' }
    expect(
      setAmountInput.safeParse({
        ...base,
        kind: 'financing_charge',
        chargeId: 'c1',
      }).success,
    ).toBe(true)
    expect(
      setAmountInput.safeParse({ ...base, kind: 'rent', chargeId: 'c1' })
        .success,
    ).toBe(false)
    expect(
      setAmountInput.safeParse({ ...base, kind: 'financing_charge' }).success,
    ).toBe(false)
  })
})

describe('A one-off charge for a month', () => {
  const valid = {
    propertyId: 'flat',
    charge: 'maintenance',
    month: '2026-03',
    amount: '0',
    note: 'Vastikevapaa kuukausi',
  }

  test('a one-off charge with its note is parsed', () => {
    expect(setChargeExceptionInput.parse(valid)).toEqual({
      propertyId: 'flat',
      charge: 'maintenance',
      month: '2026-03',
      amount: 0,
      note: 'Vastikevapaa kuukausi',
    })
  })

  test('A note that is too long is refused', () => {
    expect(monthExceptionNote.safeParse('a'.repeat(200)).success).toBe(true)
    const result = monthExceptionNote.safeParse('a'.repeat(201))
    expect(result.error?.issues[0]?.message).toBe(
      'month_exception_note_too_long',
    )
  })

  test('an empty or spaces-only note is none, and a note is trimmed', () => {
    expect(monthExceptionNote.parse('')).toBeNull()
    expect(monthExceptionNote.parse('   ')).toBeNull()
    expect(monthExceptionNote.parse('  Remontti ')).toBe('Remontti')
  })

  test('the month is YYYY-MM', () => {
    expect(typedMonth.safeParse('2026-12').success).toBe(true)
    for (const text of ['2026-13', '2026-00', '2026-3', '2026-03-01', '']) {
      expect(typedMonth.safeParse(text).success).toBe(false)
    }
  })

  test('an invalid amount is refused with amount_invalid', () => {
    const result = setChargeExceptionInput.safeParse({
      ...valid,
      amount: '-5',
    })
    expect(result.error?.issues[0]?.message).toBe('amount_invalid')
  })

  test('removing needs the flat and the one-off month', () => {
    expect(
      removeChargeExceptionInput.safeParse({ propertyId: 'flat' }).success,
    ).toBe(false)
    expect(
      removeChargeExceptionInput.safeParse({
        propertyId: 'flat',
        exceptionId: 'e1',
      }).success,
    ).toBe(true)
  })
})

describe('treatmentSearch', () => {
  test('keeps a valid set', () => {
    expect(
      treatmentSearch.parse({
        treatment: 'capitalised',
        from: '2027-01-01',
        document: 'doc-1',
      }),
    ).toEqual({
      treatment: 'capitalised',
      from: '2027-01-01',
      document: 'doc-1',
    })
    expect(treatmentSearch.parse({})).toEqual({})
  })

  test("A value the form doesn't accept is ignored", () => {
    expect(
      treatmentSearch.parse({
        treatment: 'free',
        from: '2027-01-15',
        document: 'doc-1',
      }),
    ).toEqual({ document: 'doc-1' })
    expect(
      treatmentSearch.parse({
        treatment: 'income_recognised',
        from: 'soon',
        document: 'x'.repeat(65),
      }),
    ).toEqual({ treatment: 'income_recognised' })
  })
})
