import { describe, expect, test } from 'vitest'
import { CATALOGUE } from './guidance/catalogue'
import {
  answerInput,
  MAX_PICKED_SECTIONS,
  pickInstructions,
  pickSchema,
} from './instructions'

describe('What the tax help asks the models', () => {
  test('the picker is offered every section, and may name only those', () => {
    const instructions = pickInstructions()
    for (const { id, heading, description } of CATALOGUE) {
      expect(instructions).toContain(`${id}: ${heading} – ${description}`)
    }
    expect(pickSchema()).toMatchObject({
      required: ['aihe', 'kohdat'],
      properties: {
        aihe: { enum: ['vuokratulo', 'rajattu', 'muu'] },
        kohdat: {
          maxItems: MAX_PICKED_SECTIONS,
          items: { enum: CATALOGUE.map(({ id }) => id) },
        },
      },
    })
  })

  test('the answering model reads the sentences with their numbers, then the question', () => {
    expect(
      answerInput(
        [
          {
            id: 'K5',
            document: 'Vuokratulojen verotus',
            heading: '2.1.3 Vuokravakuus',
            sentences: ['Ensimmäinen.', 'Toinen.'],
          },
        ],
        'Kysymys?',
      ),
    ).toBe(
      'OHJEEN KOHDAT\n<kohta id="K5" ohje="Vuokratulojen verotus" otsikko="2.1.3 Vuokravakuus">\n[K5.1] Ensimmäinen.\n[K5.2] Toinen.\n</kohta>\n\nKYSYMYS\nKysymys?',
    )
  })
})
