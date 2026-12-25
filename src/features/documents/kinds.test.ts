import { describe, expect, test } from 'vitest'
import { categoryLabel, documentLine, groupDocuments, kindLabel } from './kinds'
import type { DocumentCategory } from '#/server/db/schema'
import { newDocumentSearch } from './schemas'

const lease = (name: string) => ({
  name,
  kind: 'lease' as const,
  category: null,
  date: '2025-03-01',
  size: 3_400_000,
})

describe('The documents page', () => {
  test('A document named as its kind', () => {
    const kind = kindLabel.lease()
    expect(documentLine(lease(kind))).not.toContain(kind)
    expect(documentLine(lease(kind))).toHaveLength(2)
    // Case and spaces around the name don't matter.
    expect(documentLine(lease(`  ${kind.toUpperCase()} `))).toHaveLength(2)
    expect(documentLine(lease(kind.toLowerCase()))).toHaveLength(2)
    // A longer name, or another kind's name, keeps the kind.
    expect(documentLine(lease(`${kind} Aino Koski`))[0]).toBe(kind)
    expect(documentLine(lease(categoryLabel.minutes()))[0]).toBe(kind)
  })
})

describe("A housing company paper's category", () => {
  const paper = (category: DocumentCategory | null) => ({
    kind: 'housing_company' as const,
    category,
  })

  test('The documents are grouped in the page order', () => {
    const documents = [
      { id: 'o', kind: 'other' as const, category: null },
      { id: 'p', ...paper(null) },
      { id: 's', ...paper('financial_statement') },
      { id: 'm', ...paper('minutes') },
      { id: 'l', kind: 'lease' as const, category: null },
      { id: 'c', ...paper('charges') },
      { id: 'i', ...paper('meeting_invitation') },
      { id: 'n', ...paper('notice') },
    ]
    expect(
      groupDocuments(documents).map((entry) => [
        entry.group,
        entry.documents.map((d) => d.id),
      ]),
    ).toEqual([
      ['lease', ['l']],
      ['charges', ['c']],
      ['notice', ['n']],
      ['meeting_invitation', ['i']],
      ['minutes', ['m']],
      ['financial_statement', ['s']],
      ['housing_company', ['p']],
      ['other', ['o']],
    ])
  })

  test('A document keeps its order within a group, and empty groups are left out', () => {
    const documents = [
      { id: 'new', ...paper('minutes') },
      { id: 'old', ...paper('minutes') },
    ]
    expect(groupDocuments(documents)).toEqual([{ group: 'minutes', documents }])
  })

  test('The row shows the category, or without one the kind', () => {
    const row = (category: DocumentCategory | null) =>
      documentLine({
        name: 'Yhtiökokous 2026',
        ...paper(category),
        date: '2026-05-15',
        size: 1000,
      })
    expect(row('minutes')[0]).toBe(categoryLabel.minutes())
    expect(row(null)[0]).toBe(kindLabel.housing_company())
  })

  test('The address ignores a kind or category the form does not offer', () => {
    expect(
      newDocumentSearch.parse({ kind: 'charge_notice', category: 'charges' }),
    ).toEqual({ kind: undefined, category: 'charges' })
    expect(
      newDocumentSearch.parse({ kind: 'housing_company', category: 'invoice' }),
    ).toEqual({ kind: 'housing_company', category: undefined })
    expect(
      newDocumentSearch.parse({ kind: 'housing_company', category: 'charges' }),
    ).toEqual({ kind: 'housing_company', category: 'charges' })
  })
})
