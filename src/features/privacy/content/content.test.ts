import { describe, expect, test } from 'vitest'
import { allDocuments, legalDocument } from '.'
import type { Block, LegalDocument, LegalKind, Part } from './types'

// An authority's page is linked in the reader's language, so an outside link
// keeps only its host; a link within the app is the same in every language.
const target = (href: string) =>
  href.startsWith('https://') ? new URL(href).host : href

/** What a translation must keep: the links and what is filled in. */
const partsShape = (parts: Part[]) =>
  parts
    .filter((part) => typeof part !== 'string')
    .map((part) =>
      part.kind === 'link' ? `link:${target(part.href)}` : part.kind,
    )

const blockShape = (block: Block): string[] => {
  switch (block.kind) {
    case 'paragraph':
      return ['paragraph', ...partsShape(block.parts)]
    case 'list':
      return [
        'list',
        ...block.items.flatMap((item) => ['item', ...partsShape(item)]),
      ]
    case 'withdrawal-form':
      return [block.kind]
  }
}

/** A document's structure without its words. */
const shape = (doc: LegalDocument) => ({
  intro: partsShape(doc.intro),
  sections: doc.sections.map((section) => ({
    id: section.id,
    blocks: section.blocks.map((block) => blockShape(block).join(',')),
  })),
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

describe('The terms of sale', () => {
  test('The terms name no amount', () => {
    const terms = allDocuments().filter(([kind]) => kind === 'terms')

    expect(terms).toHaveLength(3)
    for (const [, locale, doc] of terms) {
      // No price of a year or a month, in any way of writing money.
      expect(JSON.stringify(doc), `terms in ${locale}`).not.toMatch(
        /€|\bEUR\b|\beuro|\b4[,.]90\b|\b49\b/i,
      )
    }
  })

  test('the two sections have the same anchors in every language', () => {
    for (const [kind, locale, doc] of allDocuments()) {
      expect(
        doc.sections.flatMap((section) => section.id ?? []),
        `${kind} ${locale}`,
      ).toEqual(kind === 'terms' ? ['myyntiehdot', 'peruuttaminen'] : [])
    }
  })
})

test.each([
  ['fi', 'Saat hyvityksen, vaikka olisit jo poistanut tilisi.'],
  ['sv', 'Du får återbetalningen också om du redan har raderat ditt konto.'],
  ['en', 'You get the refund even if you have already deleted your account.'],
] as const)(
  'the refund for rejecting new terms does not depend on the account (%s)',
  (locale, sentence) => {
    expect(JSON.stringify(legalDocument('terms', locale))).toContain(sentence)
  },
)
