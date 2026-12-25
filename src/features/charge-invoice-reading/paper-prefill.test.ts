import { describe, expect, test } from 'vitest'
import {
  afterUserChange,
  applyPaperSuggestion,
  leaveHousingCompany,
  takeBackReading,
  type PaperField,
  type PaperValues,
} from './paper-prefill'

const form: PaperValues = {
  name: 'Liite 1',
  date: '28.12.2026',
  category: '',
}
const none = new Set<PaperField>()

const suggestion = {
  name: 'Vastikelasku 7/2026–6/2027',
  date: '2026-07-01',
  category: 'charges' as const,
}

describe('applyPaperSuggestion', () => {
  test('fills in the name, the date and an empty category', () => {
    const { values, filled } = applyPaperSuggestion(form, none, suggestion)

    expect(values).toEqual({
      name: 'Vastikelasku 7/2026–6/2027',
      date: '1.7.2026',
      category: 'charges',
    })
    expect([...filled].sort()).toEqual(['category', 'date', 'name'])
  })

  test('keeps a field the user changed, and fills in the others', () => {
    const typed = {
      ...form,
      name: 'Uudet vastikkeet',
      category: 'minutes' as const,
    }

    const { values, filled } = applyPaperSuggestion(
      typed,
      new Set<PaperField>(['name', 'category']),
      { name: 'Muu nimi', date: '2026-07-01', category: 'notice' },
    )

    expect(values).toEqual({
      name: 'Uudet vastikkeet',
      date: '1.7.2026',
      category: 'minutes',
    })
    expect([...filled]).toEqual(['date'])
  })

  test('fills in a category only while none is chosen, changed or not', () => {
    const chosen = { ...form, category: 'minutes' as const }

    expect(applyPaperSuggestion(chosen, none, suggestion).values.category).toBe(
      'minutes',
    )
    expect(
      applyPaperSuggestion(form, new Set<PaperField>(['category']), suggestion)
        .values.category,
    ).toBe('')
  })

  test('keeps what the reading leaves empty', () => {
    const { values, filled } = applyPaperSuggestion(form, none, {
      name: 'Pihatalkoot',
      date: null,
      category: null,
    })

    expect(values).toEqual({ ...form, name: 'Pihatalkoot' })
    expect([...filled]).toEqual(['name'])
  })

  test('changes nothing for a reading that found nothing', () => {
    const { values, filled } = applyPaperSuggestion(form, none, {
      name: null,
      date: null,
      category: null,
    })

    expect(values).toEqual(form)
    expect(filled.size).toBe(0)
  })
})

describe('takeBackReading', () => {
  const filledIn = {
    name: 'Vastikelasku 7/2026–6/2027',
    date: '1.7.2026',
    category: 'charges' as const,
  }

  test('returns what the reading filled in to what it is without one', () => {
    expect(
      takeBackReading(
        filledIn,
        new Set<PaperField>(['name', 'date', 'category']),
        '2026-12-28',
      ),
    ).toEqual({ name: '', date: '28.12.2026', category: '' })
  })

  test('leaves a field the user changed since', () => {
    expect(
      takeBackReading(
        { ...filledIn, name: 'Vastikkeet 2026' },
        afterUserChange(
          new Set<PaperField>(['name', 'date', 'category']),
          'name',
        ),
        '2026-12-28',
      ),
    ).toEqual({ name: 'Vastikkeet 2026', date: '28.12.2026', category: '' })
  })
})

describe('leaveHousingCompany', () => {
  test('keeps the name and the date, and loses the category the reading gave', () => {
    const result = leaveHousingCompany(
      { name: 'Tiedote', date: '1.7.2026', category: 'notice' },
      new Set<PaperField>(['name', 'date', 'category']),
    )

    expect(result.values).toEqual({
      name: 'Tiedote',
      date: '1.7.2026',
      category: '',
    })
    expect([...result.fromReading].sort()).toEqual(['date', 'name'])
  })

  test('keeps a category the user chose', () => {
    expect(
      leaveHousingCompany(
        { name: 'Tiedote', date: '1.7.2026', category: 'minutes' },
        new Set<PaperField>(['name']),
      ).values.category,
    ).toBe('minutes')
  })
})
