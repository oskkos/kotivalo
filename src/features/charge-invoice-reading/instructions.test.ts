import { describe, expect, test } from 'vitest'
import {
  CHARGE_INVOICE_INSTRUCTIONS,
  chargeInvoiceAnswer,
  chargeInvoiceSchema,
} from './instructions'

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
    ).toEqual(['company', 'kind', 'periods', 'unit'])
  })

  test('asks for a basis without the default an unknown one gets', () => {
    expect(JSON.stringify(schema)).not.toContain('"default"')
  })

  test('has no draft marker the provider would have to know', () => {
    expect(schema).not.toHaveProperty('$schema')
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
      }).success,
    ).toBe(true)
  })

  test('takes an unknown basis as none', () => {
    const parsed = chargeInvoiceAnswer.safeParse({
      kind: 'charge_invoice',
      company: null,
      unit: null,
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

  test('refuses a kind it does not know', () => {
    expect(
      chargeInvoiceAnswer.safeParse({
        kind: 'receipt',
        company: null,
        unit: null,
        periods: [],
      }).success,
    ).toBe(false)
  })
})

describe('CHARGE_INVOICE_INSTRUCTIONS', () => {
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
