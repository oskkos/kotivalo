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

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/
const SHOWN_FIELD = /^(?:title|description):[ \t]*(.*)$/gm
const IMPORT_LINE = /^import\b.*$/gm
const UI_TAG = /<Ui\b[\s\S]*?\/>/g
const SHOT_TAG = /<Shot\b[\s\S]*?\/>/g
const ALT = /\balt=(?:"([^"]*)"|'([^']*)')/

/**
 * The words a reader sees on a page: its prose, its frontmatter `title` and
 * `description`, and its screenshots' `alt` texts. Left out: the rest of the
 * frontmatter, the `import` lines and the `<Ui>` tags, whose words come from
 * the messages.
 */
export function proseOf(source: string): string {
  const front = FRONTMATTER.exec(source)?.[1] ?? ''
  const shown = [...front.matchAll(SHOWN_FIELD)].map((m) =>
    m[1].replace(/^['"]|['"]$/g, ''),
  )
  const body = source
    .replace(FRONTMATTER, '')
    .replace(IMPORT_LINE, '')
    .replace(UI_TAG, ' ')
    .replace(SHOT_TAG, (tag) => {
      const alt = ALT.exec(tag)
      return ` ${alt?.[1] ?? alt?.[2] ?? ''} `
    })
  return [...shown, body].join('\n')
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
