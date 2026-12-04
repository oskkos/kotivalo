// Avoided words in the guide's prose: the term bank's `avoid` patterns for the
// page's language (spec: "Avoided words in the guide"). Pure functions; the
// shell that reads the pages is check-guide.ts.
import { wordPattern } from '../terms/term-bank.ts'

export type GuideLanguage = 'fi' | 'sv' | 'en'

/** What the check needs of the term bank: a term's word and its avoided ones. */
export type AvoidBank = Record<
  string,
  Partial<Record<GuideLanguage, { term: string; avoid?: string[] }>>
>

export interface AvoidedWord {
  word: string
  termId: string
  /** The term's word in the page's language, to use instead. */
  use: string
}

const FRONTMATTER = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/
const IMPORT_LINE = /^import\b.*$/gm
const COMPONENT_TAG = /<(?:Ui|Shot)\b[\s\S]*?\/>/g

/**
 * A page's prose: the page without its frontmatter, its `import` lines and
 * its `<Ui>` and `<Shot>` tags, whose words come from the messages or are
 * screenshots' own.
 */
export function proseOf(source: string): string {
  return source
    .replace(FRONTMATTER, '')
    .replace(IMPORT_LINE, '')
    .replace(COMPONENT_TAG, ' ')
}

/** The avoided words of `language` that the prose uses. */
export function avoidedWords(
  prose: string,
  language: GuideLanguage,
  bank: AvoidBank,
): AvoidedWord[] {
  const found: AvoidedWord[] = []
  for (const [termId, term] of Object.entries(bank)) {
    const entry = term[language]
    if (!entry) {
      continue
    }
    for (const source of entry.avoid ?? []) {
      for (const match of prose.matchAll(wordPattern(source, 'giu'))) {
        found.push({ word: match[0], termId, use: entry.term })
      }
    }
  }
  return found
}
