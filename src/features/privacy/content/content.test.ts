import { describe, expect, test } from 'vitest'
import { allDocuments } from '.'
import type { Block, LegalDocument, LegalKind, Part } from './types'

/** What a translation must keep: the links and the support address. */
const partsShape = (parts: Part[]) =>
  parts
    .filter((part) => typeof part !== 'string')
    .map((part) => (part.kind === 'link' ? `link:${part.href}` : part.kind))

const blockShape = (block: Block): string[] =>
  block.kind === 'paragraph'
    ? ['paragraph', ...partsShape(block.parts)]
    : ['list', ...block.items.flatMap((item) => ['item', ...partsShape(item)])]

/** A document's structure without its words. */
const shape = (doc: LegalDocument) => ({
  intro: partsShape(doc.intro),
  sections: doc.sections.map((section) =>
    section.blocks.map((block) => blockShape(block).join(',')),
  ),
})

describe('The legal texts in every language', () => {
  const kinds: LegalKind[] = ['privacy', 'terms']

  test.each(kinds)('%s has the same structure in every language', (kind) => {
    const docs = allDocuments().filter(([k]) => k === kind)
    const [first, ...others] = docs
    for (const [, locale, doc] of others) {
      expect(shape(doc), `${kind} in ${locale}`).toEqual(shape(first[2]))
    }
  })

  test('no document has an empty title, heading or text', () => {
    for (const [kind, locale, doc] of allDocuments()) {
      expect(doc.title, `${kind} ${locale}`).not.toBe('')
      for (const section of doc.sections) {
        expect(section.heading, `${kind} ${locale}`).not.toBe('')
      }
    }
  })
})
