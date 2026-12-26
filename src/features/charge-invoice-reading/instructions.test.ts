import { describe, expect, test } from 'vitest'
import { toStoredReading as toStored } from './stored-reading'
import {
  CHARGE_INVOICE_INSTRUCTIONS,
  chargeInvoiceAnswer,
  chargeInvoiceSchema,
  type ChargeInvoiceAnswer,
} from './instructions'

const toStoredReading = (answer: ChargeInvoiceAnswer, pages = 12) =>
  toStored(answer, pages)

const NO_TREATMENT = {
  treatment: 'not_stated',
  decided: null,
  from: null,
  quote: null,
}

interface Schema {
  type: string
  properties: Record<string, unknown>
  required: string[]
  additionalProperties: boolean
}

/** Every object in the schema, with where it is. */
function objects(node: unknown, path = 'answer'): [string, Schema][] {
  if (typeof node !== 'object' || node === null) {
    return []
  }
  const found: [string, Schema][] = []
  const schema = node as Record<string, unknown>
  if (schema.type === 'object') {
    found.push([path, node as Schema])
  }
  for (const [key, value] of Object.entries(schema)) {
    found.push(...objects(value, `${path}.${key}`))
  }
  return found
}

describe('chargeInvoiceSchema', () => {
  const schema = chargeInvoiceSchema()

  test('is strict: every property required and no additional ones, at every level', () => {
    const all = objects(schema)
    expect(all.map(([path]) => path)).toEqual([
      'answer',
      'answer.properties.periods.items',
      'answer.properties.periods.items.properties.lines.items',
      'answer.properties.financing_treatment',
      'answer.properties.summary.anyOf.0.items',
      'answer.properties.dates.anyOf.0.items',
    ])
    for (const [, object] of all) {
      expect(object.additionalProperties).toBe(false)
      expect([...object.required].sort()).toEqual(
        Object.keys(object.properties).sort(),
      )
    }
  })

  test('asks for the tested fields', () => {
    expect(
      Object.keys((schema as unknown as Schema).properties).sort(),
    ).toEqual([
      'about_date',
      'category',
      'company',
      'date',
      'dates',
      'financing_treatment',
      'kind',
      'name',
      'periods',
      'summary',
      'unit',
    ])
  })

  test('asks for the name and the two dates as required text or none', () => {
    const properties = (schema as unknown as Schema).properties
    for (const field of ['name', 'date', 'about_date']) {
      expect(JSON.stringify(properties[field])).toContain('"string"')
      expect(JSON.stringify(properties[field])).toContain('"null"')
      expect((schema as unknown as Schema).required).toContain(field)
    }
  })

  test('asks for the category as a required field of a fixed list', () => {
    const category = JSON.stringify(
      (schema as unknown as Schema).properties.category,
    )
    for (const word of [
      'charges',
      'notice',
      'meeting_invitation',
      'minutes',
      'financial_statement',
      'null',
    ]) {
      expect(category).toContain(`"${word}"`)
    }
    expect((schema as unknown as Schema).required).toContain('category')
  })

  test('asks for the summary and the dates as required lists, the status from a fixed list', () => {
    const properties = (schema as unknown as Schema).properties
    const points = (
      properties.summary as {
        anyOf: { items?: Schema }[]
      }
    ).anyOf[0].items
    const dates = (properties.dates as { anyOf: { items?: Schema }[] }).anyOf[0]
      .items

    expect(Object.keys(points?.properties ?? {}).sort()).toEqual([
      'page',
      'status',
      'text',
    ])
    expect(JSON.stringify(points?.properties.status)).toContain(
      '"enum":["decided","proposed","info"]',
    )
    expect(Object.keys(dates?.properties ?? {}).sort()).toEqual([
      'date',
      'page',
      'time',
      'what',
    ])
    expect((schema as unknown as Schema).required).toEqual(
      expect.arrayContaining(['summary', 'dates']),
    )
  })

  test('asks for a basis without the default an unknown one gets', () => {
    expect(JSON.stringify(schema)).not.toContain('"default"')
  })

  test('has no draft marker the provider would have to know', () => {
    expect(schema).not.toHaveProperty('$schema')
  })
})

describe('the prompt', () => {
  test('asks for the summary and the dates with their limits', () => {
    for (const text of [
      '- "summary":',
      'at most 8 points',
      '- "dates":',
      "Never write a person's name",
      '"päätettiin uusia", not "uusittiin"',
      'as always in an invitation to a meeting',
    ]) {
      expect(CHARGE_INVOICE_INSTRUCTIONS).toContain(text)
    }
  })
})

describe('chargeInvoiceAnswer', () => {
  test('takes a document with no charges', () => {
    expect(
      chargeInvoiceAnswer.safeParse({
        kind: 'other',
        company: null,
        unit: null,
        periods: [],
        financing_treatment: NO_TREATMENT,
      }).success,
    ).toBe(true)
  })

  test('takes an unknown basis as none', () => {
    const parsed = chargeInvoiceAnswer.safeParse({
      kind: 'charge_invoice',
      company: null,
      unit: null,
      financing_treatment: NO_TREATMENT,
      periods: [
        {
          start: null,
          end: null,
          monthly_total: null,
          lines: [
            {
              type: 'water',
              name: 'Vesimaksu',
              premises: 'any',
              unit_price: 5.5,
              basis: 'litre',
              quantity: 8,
              monthly_amount: 44,
            },
          ],
        },
      ],
    })

    expect(parsed.data?.periods[0].lines[0].basis).toBeNull()
  })

  test("A category the reading doesn't know is none", () => {
    const answer = (category: unknown) =>
      chargeInvoiceAnswer.safeParse({
        kind: 'other',
        category,
        company: null,
        unit: null,
        periods: [],
        financing_treatment: NO_TREATMENT,
      })

    expect(answer('budget').data?.category).toBeNull()
    expect(answer(undefined).data?.category).toBeNull()
    expect(answer('minutes').data?.category).toBe('minutes')
  })

  test('A name or a date that is not text is none, and the rest of the answer stays', () => {
    const parsed = chargeInvoiceAnswer.safeParse({
      kind: 'other',
      category: 'minutes',
      company: 'As Oy Koivupolku 7',
      unit: null,
      periods: [],
      financing_treatment: NO_TREATMENT,
      name: 42,
      date: { day: 1 },
    })

    expect(parsed.success).toBe(true)
    expect(parsed.data).toMatchObject({
      category: 'minutes',
      company: 'As Oy Koivupolku 7',
      name: null,
      date: null,
      about_date: null,
    })
  })

  test('refuses a kind it does not know', () => {
    expect(
      chargeInvoiceAnswer.safeParse({
        kind: 'receipt',
        company: null,
        unit: null,
        periods: [],
        financing_treatment: NO_TREATMENT,
      }).success,
    ).toBe(false)
  })
})

describe('chargeInvoiceAnswer: the treatment', () => {
  const base = { kind: 'charge_notice', company: null, unit: null, periods: [] }

  test('takes a treatment with its sentence', () => {
    expect(
      chargeInvoiceAnswer.safeParse({
        ...base,
        financing_treatment: {
          treatment: 'fund',
          decided: false,
          from: '2027-01-01',
          quote: 'Rahoitusvastikkeet rahastoidaan.',
        },
      }).success,
    ).toBe(true)
  })

  test('refuses an answer without the treatment or with a word it does not know', () => {
    expect(chargeInvoiceAnswer.safeParse(base).success).toBe(false)
    expect(
      chargeInvoiceAnswer.safeParse({
        ...base,
        financing_treatment: { ...NO_TREATMENT, treatment: 'capitalised' },
      }).success,
    ).toBe(false)
  })
})

describe('chargeInvoiceAnswer: what is stored', () => {
  test('A stored reading holds neither the name nor the dates', () => {
    const stored = toStoredReading(
      chargeInvoiceAnswer.parse({
        kind: 'other',
        category: 'notice',
        company: null,
        unit: null,
        periods: [],
        financing_treatment: NO_TREATMENT,
        name: 'Pihatalkoot 9.5.2026',
        date: '2026-04-20',
        about_date: '2026-05-09',
      }),
    )

    expect(Object.keys(stored)).not.toContain('name')
    expect(Object.keys(stored)).not.toContain('date')
    expect(Object.keys(stored)).not.toContain('about_date')
    expect(JSON.stringify(stored)).not.toContain('Pihatalkoot')
    expect(JSON.stringify(stored)).not.toContain('2026-04-20')
  })
})

describe('CHARGE_INVOICE_INSTRUCTIONS: the name and the dates', () => {
  test('ask for the name, the paper’s own date and the date it is about', () => {
    for (const field of ['"name"', '"date"', '"about_date"']) {
      expect(CHARGE_INVOICE_INSTRUCTIONS).toContain(field)
    }
    expect(CHARGE_INVOICE_INSTRUCTIONS).toContain('Never a due date (eräpäivä)')
  })
})

describe('CHARGE_INVOICE_INSTRUCTIONS', () => {
  test('asks for the treatment and warns about the loan share payments', () => {
    expect(CHARGE_INVOICE_INSTRUCTIONS).toContain('"financing_treatment"')
    expect(CHARGE_INVOICE_INSTRUCTIONS).toContain('lainaosuussuoritukset')
    expect(CHARGE_INVOICE_INSTRUCTIONS).toContain('"quote"')
  })

  test('names the five categories, with a null for none', () => {
    for (const category of [
      'charges',
      'notice',
      'meeting_invitation',
      'minutes',
      'financial_statement',
    ]) {
      expect(CHARGE_INVOICE_INSTRUCTIONS).toContain(`"${category}"`)
    }
    expect(CHARGE_INVOICE_INSTRUCTIONS).toContain('"category"')
    expect(CHARGE_INVOICE_INSTRUCTIONS).toContain('null: none of these')
  })

  test('names the four kinds and ends asking for only the JSON', () => {
    for (const kind of [
      'charge_invoice',
      'charge_notice',
      'charge_proposal',
      'other',
    ]) {
      expect(CHARGE_INVOICE_INSTRUCTIONS).toContain(`"${kind}"`)
    }
    expect(
      CHARGE_INVOICE_INSTRUCTIONS.endsWith('Return only the JSON object.'),
    ).toBe(true)
  })
})
