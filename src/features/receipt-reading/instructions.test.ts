import { describe, expect, test } from 'vitest'
import { categoriesOf } from '#/features/transactions/categories'
import {
  EXPENSE_CATEGORIES,
  receiptAnswer,
  receiptInstructions,
  receiptSchema,
} from './instructions'

describe('receiptSchema', () => {
  const schema = receiptSchema() as {
    type: string
    properties: Record<string, unknown>
    required: string[]
    additionalProperties: boolean
  }

  test('is strict: every property required and no additional ones', () => {
    expect(schema.type).toBe('object')
    expect(schema.additionalProperties).toBe(false)
    expect(schema.required.sort()).toEqual(
      Object.keys(schema.properties).sort(),
    )
    expect(Object.keys(schema.properties).sort()).toEqual([
      'category',
      'date',
      'description',
      'kind',
      'total',
      'vendor',
    ])
  })

  test('has no draft marker the provider would have to know', () => {
    expect(schema).not.toHaveProperty('$schema')
  })
})

describe('EXPENSE_CATEGORIES', () => {
  test('are the expense categories of the entry form', () => {
    expect([...EXPENSE_CATEGORIES]).toEqual(categoriesOf('expense'))
  })
})

describe('receiptAnswer', () => {
  test('takes null for every value but the kind', () => {
    expect(
      receiptAnswer.safeParse({
        kind: 'receipt',
        total: null,
        date: null,
        vendor: null,
        category: null,
        description: null,
      }).success,
    ).toBe(true)
  })

  test('refuses a category that is not an expense category', () => {
    for (const category of ['other_income', 'tenant_water_charge', 'food']) {
      expect(
        receiptAnswer.safeParse({
          kind: 'receipt',
          total: 1,
          date: null,
          vendor: null,
          category,
          description: null,
        }).success,
      ).toBe(false)
    }
  })
})

describe('receiptInstructions', () => {
  test('names the expense categories and no income category', () => {
    const text = receiptInstructions('fi')
    for (const category of EXPENSE_CATEGORIES) {
      expect(text).toContain(`"${category}"`)
    }
    expect(text).not.toContain('other_income')
    expect(text).toContain('A wrong value is worse than null')
  })

  test("The description is in the user's language", () => {
    expect(receiptInstructions('sv')).toContain('in Swedish')
    expect(receiptInstructions('en')).toContain('in English')
    expect(receiptInstructions('fi')).toContain('in Finnish')
  })

  test('asks for the paid date of a receipt and the kind of the document', () => {
    const text = receiptInstructions('fi')
    expect(text).toContain('"kind"')
    expect(text).toContain('the day it was paid')
    expect(text).toContain('housing_charge')
  })
})
