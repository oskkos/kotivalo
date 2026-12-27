// Reading the Tax Administration's guidance for the tax help (openspec:
// tax-help, "Keeping the guidance up to date"; design.md decisions 1 and 8).
// Pure: the pages come in as text, so the tests use small saved pages.
import {
  CATALOGUE,
  GUIDANCE_DOCUMENTS,
  type CatalogueSection,
  type GuidanceDocument,
  type GuidanceDocumentId,
  type GuidanceSection,
  type GuidanceText,
} from '../../src/features/tax-help/guidance/catalogue.ts'

/** A page's text, or why it couldn't be read. */
export type Page = { html: string } | { error: string }

interface PageSection {
  heading: string
  anchor: string | undefined
  text: string
}

export function normaliseSpace(text: string): string {
  return text.replace(/[\s\u00a0]+/g, ' ').trim()
}

// The HTML 4 names for U+00A0 to U+00FF, in order, and a few of the punctuation.
const LATIN1 =
  'nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml'.split(
    ' ',
  )

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  ndash: '\u2013',
  mdash: '\u2014',
  lsquo: '\u2018',
  rsquo: '\u2019',
  ldquo: '\u201c',
  rdquo: '\u201d',
  hellip: '\u2026',
  euro: '\u20ac',
  ...Object.fromEntries(
    LATIN1.map((name, index) => [name, String.fromCodePoint(0xa0 + index)]),
  ),
}

function decodeEntities(text: string): string {
  return text.replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (whole, code: string) => {
      if (code.startsWith('#x') || code.startsWith('#X')) {
        return String.fromCodePoint(parseInt(code.slice(2), 16))
      }
      if (code.startsWith('#')) {
        return String.fromCodePoint(parseInt(code.slice(1), 10))
      }
      return ENTITIES[code] ?? whole
    },
  )
}

// What a page has round its guidance: the notes for screen readers where an
// example starts and ends, the date of the page's last change and its keywords.
const FURNITURE = [
  /<p class="sr-only">\s*Huomio osio[^<]*<\/p>/gi,
  /<div class="page-modified">[\s\S]*?<\/div>/gi,
  /<div class="tag-links">[\s\S]*?<\/div>/gi,
]

/** The officials who signed the guidance, a line each with a title and a name. */
const SIGNATURE =
  /^(\p{Ll}+ )?\p{Ll}*(asiantuntija|tarkastaja|johtaja|päällikkö)( \p{Lu}[\p{L}-]+){2,3}$/u

/** Markup to text, a line for each block. */
function cleanHtml(fragment: string): string {
  const text = FURNITURE.reduce(
    (rest, pattern) => rest.replace(pattern, ' '),
    fragment,
  )
    .replace(/<(script|style|nav|svg)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|li|h\d|tr|div|ul|ol|table)>|<br[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
  return decodeEntities(text)
    .replace(/\u00ad/g, '')
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim()
}

/** The page's main content cut at its headings, as the test of 2026-12-26 did. */
export function pageSections(html: string): PageSection[] {
  const main = /<main\b[\s\S]*?<\/main>/i.exec(html)?.[0] ?? html
  const parts = main.split(/(<h[1-4]\b[^>]*>[\s\S]*?<\/h[1-4]>)/i)
  const sections: PageSection[] = []
  for (let i = 1; i < parts.length; i += 2) {
    const tag = parts[i] ?? ''
    if (tag.includes('banner-block')) {
      continue
    }
    const anchor = /<h\d[^>]*\sid="([^"]+)"/i.exec(tag)?.[1]
    sections.push({
      heading: normaliseSpace(cleanHtml(tag)),
      anchor:
        anchor === undefined || anchor.includes('main-title')
          ? undefined
          : decodeEntities(anchor),
      text: cleanHtml(parts[i + 1] ?? ''),
    })
  }
  return sections
}

/** A sentence is a line, or a stop followed by a capital letter. */
export function splitSentences(text: string): string[] {
  return text
    .split(/\n|(?<=[a-zäöå)\d]{2}[.!?]) (?=[A-ZÄÖÅ])/)
    .map((sentence) => normaliseSpace(sentence))
    .filter((sentence) => sentence !== '' && !SIGNATURE.test(sentence))
}

export interface Built {
  guidance: GuidanceText
  /** What could not be found or read, naming the page or the section. */
  problems: string[]
}

export function buildGuidance(
  pages: Record<GuidanceDocumentId, Page>,
  readOn: string,
  catalogue: readonly CatalogueSection[] = CATALOGUE,
  documents: readonly GuidanceDocument[] = GUIDANCE_DOCUMENTS,
): Built {
  const problems: string[] = []
  const parsed = new Map<GuidanceDocumentId, PageSection[]>()
  for (const document of documents) {
    const page = pages[document.id]
    if ('error' in page) {
      problems.push(`The page "${document.name}" can't be read: ${page.error}`)
    } else {
      const sections = pageSections(page.html)
      if (
        !catalogue.some((entry) => entry.document === document.id) ||
        sections.length > 0
      ) {
        parsed.set(document.id, sections)
      } else {
        problems.push(`The page "${document.name}" has no sections`)
      }
    }
  }
  const sections: Partial<Record<string, GuidanceSection>> = {}
  for (const entry of catalogue) {
    const document = documents.find(({ id }) => id === entry.document)
    const page = parsed.get(entry.document)
    if (document === undefined || page === undefined) {
      continue
    }
    const found = page.filter(
      ({ heading }) => heading === normaliseSpace(entry.heading),
    )
    const section = found[0] as PageSection | undefined
    const ambiguous = found.length > 1 && entry.firstHeading !== true
    if (ambiguous || section === undefined) {
      problems.push(
        `The section ${entry.id} "${entry.heading}" is ${found.length === 0 ? 'gone from' : 'twice on'} the page "${document.name}"`,
      )
      continue
    }
    const all = splitSentences(section.text)
    const sentences =
      entry.firstSentences === undefined
        ? all
        : all.slice(0, entry.firstSentences)
    if (sentences.length === 0) {
      problems.push(
        `The section ${entry.id} "${entry.heading}" of the page "${document.name}" has no text`,
      )
      continue
    }
    sections[entry.id] = {
      document: entry.document,
      heading: section.heading,
      url:
        section.anchor === undefined
          ? document.url
          : `${document.url}#${section.anchor}`,
      sentences,
    }
  }
  return { guidance: { readOn, sections }, problems }
}

/**
 * What differs between the saved guidance and a fresh reading, a line for each
 * changed section. Whitespace doesn't count, because `buildGuidance` has
 * already normalised it.
 */
export function guidanceChanges(
  saved: GuidanceText,
  fresh: GuidanceText,
  catalogue: readonly CatalogueSection[] = CATALOGUE,
): string[] {
  const changes: string[] = []
  for (const { id, heading } of catalogue) {
    const before = saved.sections[id]
    const after = fresh.sections[id]
    if (before === undefined && after === undefined) {
      continue
    }
    if (before === undefined) {
      changes.push(`${id} "${heading}" is new`)
    } else if (after === undefined) {
      changes.push(`${id} "${heading}" is gone`)
    } else if (
      before.heading !== after.heading ||
      before.url !== after.url ||
      JSON.stringify(before.sentences) !== JSON.stringify(after.sentences)
    ) {
      changes.push(`${id} "${heading}" has changed`)
    }
  }
  for (const id of Object.keys(saved.sections)) {
    if (!catalogue.some((entry) => entry.id === id)) {
      changes.push(`${id} is saved but not in the catalogue`)
    }
  }
  return changes
}
