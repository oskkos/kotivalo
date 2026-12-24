import { describe, expect, test } from 'vitest'
import { applySuggestion, type PrefilledField } from './prefill'
import type { Suggestion } from './suggestion'

const values = {
  type: 'expense' as const,
  amount: '',
  category: 'annual_repair' as const,
  date: '24.12.2026',
  note: '',
}

const suggestion: Suggestion = {
  kind: 'receipt',
  amount: 6415,
  date: '2026-11-14',
  category: 'insurance',
  note: 'Seinämaali ja maalitela · Rauta-Esimerkki Oy',
}

const none = new Set<PrefilledField>()

describe('applySuggestion', () => {
  test('fills in every field the user has not changed and lists them', () => {
    const result = applySuggestion(values, none, suggestion)

    expect(result.values).toEqual({
      type: 'expense',
      amount: '64,15',
      category: 'insurance',
      date: '14.11.2026',
      note: 'Seinämaali ja maalitela · Rauta-Esimerkki Oy',
    })
    expect([...result.filled].sort()).toEqual([
      'amount',
      'category',
      'date',
      'note',
    ])
  })

  test('A field the user typed in is kept', () => {
    const result = applySuggestion(
      { ...values, amount: '60,00' },
      new Set<PrefilledField>(['amount']),
      suggestion,
    )

    expect(result.values.amount).toBe('60,00')
    expect(result.filled.has('amount')).toBe(false)
    expect(result.values.date).toBe('14.11.2026')
    expect(result.values.note).toBe(suggestion.note)
    expect(result.filled.has('category')).toBe(true)
  })

  test('the note is filled in only when the user has not changed it', () => {
    const result = applySuggestion(
      { ...values, note: 'oma muistiinpano' },
      new Set<PrefilledField>(['note']),
      suggestion,
    )

    expect(result.values.note).toBe('oma muistiinpano')
    expect(result.filled.has('note')).toBe(false)
  })

  test('a field the reading leaves empty keeps its value', () => {
    const result = applySuggestion(
      { ...values, amount: '12,00', note: 'jo kirjoitettu' },
      none,
      { kind: 'invoice', amount: null, date: null, category: null, note: null },
    )

    expect(result.values).toEqual({
      ...values,
      amount: '12,00',
      note: 'jo kirjoitettu',
    })
    expect(result.filled.size).toBe(0)
  })

  test('a suggestion of nothing changes nothing', () => {
    const result = applySuggestion(values, none, {
      kind: 'other',
      amount: null,
      date: null,
      category: null,
      note: null,
    })

    expect(result.values).toEqual(values)
    expect(result.filled.size).toBe(0)
  })

  test('does not change the values it was given', () => {
    const before = { ...values }

    applySuggestion(values, none, suggestion)

    expect(values).toEqual(before)
  })
})
