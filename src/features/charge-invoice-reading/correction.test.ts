import { describe, expect, test } from 'vitest'
import {
  correctionDefaults,
  correctionInput,
  initialChoice,
  optionsFor,
} from './correction'
import type { ChargeLabels } from './labels'
import { invoice, invoicePeriod, line } from './test-data'

// jsdom-free: the messages follow the default language, so only values are
// compared, and labels where a test names them.
const labels: ChargeLabels = {
  financing: [
    { id: 'julkisivu', name: 'Julkisivu' },
    { id: 'hissi', name: 'Hissi' },
  ],
  usage: [
    { id: 'vesi', kind: 'water', basis: 'per_occupant', description: null },
    { id: 'netti', kind: 'other', basis: 'fixed', description: 'Netti' },
    { id: 'halli', kind: 'parking', basis: 'fixed', description: null },
  ],
}

const values = (type: Parameters<typeof optionsFor>[0]) =>
  optionsFor(type, labels)?.map((option) => option.value)

describe('What a line may be set to', () => {
  test('a maintenance line is the maintenance charge or left out', () => {
    expect(values('maintenance')).toEqual(['maintenance', 'skip'])
  })

  test('a financing line is one of the financing charges, new or left out', () => {
    expect(values('financing')).toEqual(['julkisivu', 'hissi', 'new', 'skip'])
  })

  test('a usage line is the usage charges of its kind, new or left out', () => {
    expect(values('water')).toEqual(['vesi', 'new', 'skip'])
    expect(values('parking')).toEqual(['halli', 'new', 'skip'])
    expect(values('telecom')).toEqual(['netti', 'new', 'skip'])
    expect(values('other')).toEqual(['netti', 'new', 'skip'])
    expect(values('sauna')).toEqual(['new', 'skip'])
  })

  test('A project fee and an extra maintenance charge have no choice', () => {
    expect(optionsFor('project', labels)).toBeUndefined()
    expect(optionsFor('extra_maintenance', labels)).toBeUndefined()
  })
})

describe('What a line starts as', () => {
  test("the user's earlier choice wins over the match", () => {
    expect(initialChoice('skip', { type: 'financing', id: 'hissi' })).toBe(
      'skip',
    )
  })

  test('the automatic match is the starting choice', () => {
    expect(initialChoice(undefined, { type: 'maintenance' })).toBe(
      'maintenance',
    )
    expect(initialChoice(undefined, { type: 'financing', id: 'hissi' })).toBe(
      'hissi',
    )
    expect(initialChoice(undefined, { type: 'usage', ids: ['vesi'] })).toBe(
      'vesi',
    )
    expect(initialChoice(undefined, { type: 'new' })).toBe('new')
    expect(initialChoice(undefined, { type: 'none' })).toBe('skip')
  })

  test('a charge an earlier period creates is a new one', () => {
    expect(initialChoice(undefined, { type: 'financing', id: 'new:0' })).toBe(
      'new',
    )
    expect(initialChoice(undefined, { type: 'usage', ids: ['new:1'] })).toBe(
      'new',
    )
  })

  test('a line that needs a choice, or sums several charges, starts unchosen', () => {
    expect(
      initialChoice(undefined, {
        type: 'choice',
        options: [{ type: 'financing', id: 'hissi' }],
      }),
    ).toBe('')
    expect(initialChoice(undefined, { type: 'usage', ids: ['a', 'b'] })).toBe(
      '',
    )
    expect(initialChoice(undefined, undefined)).toBe('')
  })
})

describe('The form and what it sends', () => {
  const reading = invoice([
    invoicePeriod(
      [
        line('maintenance', 'Hoitovastike', 22800),
        line('financing', 'Pääomavastike 4', 4500),
        line('project', 'Projekti', 1000),
      ],
      { start: null },
    ),
  ])
  const resolutions = [
    { period: 0, line: 0, resolution: { type: 'maintenance' as const } },
    {
      period: 0,
      line: 1,
      resolution: {
        type: 'choice' as const,
        options: [{ type: 'financing' as const, id: 'hissi' }],
      },
    },
  ]
  const ids = { propertyId: 'flat', documentId: 'doc', version: 'v1' }

  test('the form starts from the reading', () => {
    expect(correctionDefaults(reading, resolutions, labels)).toEqual({
      periods: [
        {
          start: '',
          lines: [
            { amount: '228,00', target: 'maintenance' },
            { amount: '45,00', target: '' },
            { amount: '10,00', target: '' },
          ],
        },
      ],
    })
  })

  test('nothing changed sends nothing', () => {
    const initial = correctionDefaults(reading, resolutions, labels)

    expect(correctionInput(ids, reading, initial, initial)).toEqual({
      ...ids,
      periods: [
        {
          start: null,
          lines: [
            { amount: null, target: null },
            { amount: null, target: null },
            { amount: null, target: null },
          ],
        },
      ],
    })
  })

  test('only what the user changed is sent', () => {
    const initial = correctionDefaults(reading, resolutions, labels)
    const changed = {
      periods: [
        {
          start: '2026-07',
          lines: [
            { amount: '230,00', target: 'maintenance' },
            { amount: '45,00', target: 'hissi' },
            { amount: '10,00', target: '' },
          ],
        },
      ],
    }

    expect(correctionInput(ids, reading, changed, initial).periods).toEqual([
      {
        start: '2026-07',
        lines: [
          { amount: '230,00', target: null },
          { amount: null, target: 'hissi' },
          { amount: null, target: null },
        ],
      },
    ])
  })

  describe('a charge chosen earlier', () => {
    const stored = (target: string) =>
      invoice([
        invoicePeriod([line('financing', 'Pääomavastike 4', 4500, { target })]),
      ])
    const resolved = [
      {
        period: 0,
        line: 0,
        resolution: { type: 'financing' as const, id: 'hissi' },
      },
    ]
    const sent = (target: string, chosen?: string) => {
      const initial = correctionDefaults(stored(target), resolved, labels)
      const values = structuredClone(initial)
      if (chosen !== undefined) {
        values.periods[0].lines[0].target = chosen
      }
      return correctionInput(ids, stored(target), values, initial).periods[0]
        .lines[0].target
    }

    test('is sent again when it is left as it was', () => {
      expect(sent('julkisivu')).toBe('julkisivu')
      expect(sent('skip')).toBe('skip')
    })

    test('is replaced by another choice', () => {
      expect(sent('skip', 'hissi')).toBe('hissi')
    })

    test('is dropped when the charge has been removed since', () => {
      expect(sent('poistettu')).toBeNull()
    })
  })
})
