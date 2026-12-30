import { describe, expect, test } from 'vitest'
import type { StoredTreatment } from './stored-reading'
import { treatmentSuggestion, type FlatTreatments } from './treatment'

const SENTENCE = 'Yhtiökokous päätti, että rahoitusvastikkeet tuloutetaan.'

const document = (more: Partial<StoredTreatment> = {}): StoredTreatment => ({
  value: 'income_recognised',
  decided: 'decided',
  from: null,
  sentence: SENTENCE,
  ...more,
})

const flat = (
  treatments: FlatTreatments['treatments'] = [],
  ownedFrom: string | null = '2025-01-01',
): FlatTreatments => ({ treatments, ownedFrom })

const capitalised = (validFrom: string, validTo: string | null = null) => ({
  validFrom,
  validTo,
  value: 'capitalised' as const,
})
const income = (validFrom: string, validTo: string | null = null) => ({
  validFrom,
  validTo,
  value: 'income_recognised' as const,
})

describe('The financing charge treatment from a document', () => {
  test("A decided treatment differs from the flat's", () => {
    expect(
      treatmentSuggestion(document(), flat([capitalised('2025-01-01')])),
    ).toEqual({
      treatment: 'income_recognised',
      sentence: SENTENCE,
      latest: capitalised('2025-01-01'),
      compared: capitalised('2025-01-01'),
      comparedOn: null,
      historyFrom: '2025-01-01',
      status: 'change',
      month: null,
    })
  })

  test('A decided treatment on a flat without one', () => {
    expect(treatmentSuggestion(document(), flat())).toMatchObject({
      status: 'set',
      latest: undefined,
    })
  })

  test("The flat's treatment matches the document", () => {
    expect(
      treatmentSuggestion(document(), flat([income('2026-01-01')])),
    ).toMatchObject({ status: 'same', month: null })
  })

  test('Without a start date the latest period is compared', () => {
    const suggestion = treatmentSuggestion(
      document(),
      flat([income('2025-01-01', '2026-12-31'), capitalised('2027-01-01')]),
    )

    expect(suggestion).toMatchObject({
      status: 'change',
      latest: capitalised('2027-01-01'),
      compared: capitalised('2027-01-01'),
      comparedOn: null,
    })
  })

  test('A start date in the latest period is compared with it', () => {
    expect(
      treatmentSuggestion(
        document({ from: '2026-07-15' }),
        flat([capitalised('2025-01-01')]),
      ),
    ).toMatchObject({
      status: 'change',
      compared: capitalised('2025-01-01'),
      comparedOn: '2026-07-01',
      month: '2026-07-01',
    })
  })

  test('A start date matching an earlier period', () => {
    expect(
      treatmentSuggestion(
        document({ from: '2026-01-01' }),
        flat([income('2026-01-01', '2026-06-30'), capitalised('2026-07-01')]),
      ),
    ).toMatchObject({
      status: 'same',
      compared: income('2026-01-01', '2026-06-30'),
      latest: capitalised('2026-07-01'),
      month: null,
    })
  })

  test('A start date before the first period', () => {
    expect(
      treatmentSuggestion(
        document({ value: 'capitalised', from: '2027-01-01' }),
        flat([income('2027-07-01')]),
      ),
    ).toMatchObject({
      status: 'set',
      compared: undefined,
      comparedOn: '2027-01-01',
      latest: income('2027-07-01'),
      month: '2027-01-01',
    })
  })

  test('A start date between two periods is not offered', () => {
    expect(
      treatmentSuggestion(
        document({ value: 'capitalised', from: '2027-01-01' }),
        flat([income('2026-01-01', '2027-12-31'), capitalised('2028-01-01')]),
      ),
    ).toMatchObject({
      status: 'between',
      compared: income('2026-01-01', '2027-12-31'),
      latest: capitalised('2028-01-01'),
      historyFrom: '2026-01-01',
      month: null,
    })
  })

  test('A start date between two periods that matches', () => {
    expect(
      treatmentSuggestion(
        document({ value: 'capitalised', from: '2027-01-01' }),
        flat([capitalised('2026-01-01', '2027-12-31'), income('2028-01-01')]),
      ),
    ).toMatchObject({ status: 'same', month: null })
  })

  test('a day in a gap between periods has no period and is set', () => {
    expect(
      treatmentSuggestion(
        document({ from: '2027-01-01' }),
        flat([capitalised('2026-01-01', '2026-12-31'), income('2028-01-01')]),
      ),
    ).toMatchObject({ status: 'set', compared: undefined })
  })

  test('the latest period is found whatever the order given', () => {
    expect(
      treatmentSuggestion(
        document(),
        flat([capitalised('2027-01-01'), income('2025-01-01', '2026-12-31')]),
      )?.latest,
    ).toEqual(capitalised('2027-01-01'))
  })

  test('A capitalised treatment is suggested', () => {
    expect(
      treatmentSuggestion(document({ value: 'capitalised' }), flat()),
    ).toMatchObject({ treatment: 'capitalised', status: 'set' })
  })

  test('A proposed treatment is not suggested', () => {
    const suggestion = treatmentSuggestion(
      document({ decided: 'proposed', from: '2027-01-01' }),
      flat([capitalised('2025-01-01')]),
    )

    expect(suggestion).toMatchObject({
      status: 'proposed',
      sentence: SENTENCE,
      month: null,
    })
  })

  test('A treatment not known to be decided is not suggested', () => {
    expect(
      treatmentSuggestion(document({ decided: 'unknown' }), flat()),
    ).toMatchObject({ status: 'undecided', month: null })
  })

  test('No part without a treatment', () => {
    expect(treatmentSuggestion(null, flat())).toBeUndefined()
  })
})

describe('Setting the treatment a document suggests', () => {
  test('A start date from the document fills in the month', () => {
    expect(
      treatmentSuggestion(document({ from: '2027-01-01' }), flat())?.month,
    ).toBe('2027-01-01')
    // A date inside a month is the month's first day.
    expect(
      treatmentSuggestion(
        document({ from: '2027-03-15' }),
        flat([capitalised('2025-01-01')]),
      )?.month,
    ).toBe('2027-03-01')
  })

  test("A start before the ownership fills in the ownership's month", () => {
    expect(
      treatmentSuggestion(
        document({ from: '2024-01-01' }),
        flat([], '2025-03-12'),
      )?.month,
    ).toBe('2025-03-01')
  })

  test('without a first ownership month the start is kept', () => {
    expect(
      treatmentSuggestion(document({ from: '2024-01-01' }), flat([], null))
        ?.month,
    ).toBe('2024-01-01')
  })

  test('there is no month without a start date', () => {
    expect(treatmentSuggestion(document(), flat())?.month).toBeNull()
  })
})
