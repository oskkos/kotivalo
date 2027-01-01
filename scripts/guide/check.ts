// The guide's drift check: pure functions over parsed input. The shell that
// reads the files is check-guide.ts.
import { uiText, type Messages } from '../../docs/guide/lib/ui-text.ts'
import { avoidedWords, type AvoidBank, type GuideLanguage } from './avoided.ts'
import { requirementHash } from './hash.ts'
import type { Requirement } from '../traceability/spec.ts'

export interface Citation {
  spec: string
  name: string
  /** As the frontmatter's YAML gives it: an unquoted hash may be a number. */
  hash: unknown
}

export interface GuidePage {
  /** The page's path under docs/guide/src/content/docs, for messages. */
  page: string
  /** The page's language, from its folder; Finnish when left out. */
  language?: GuideLanguage
  /** The page's prose (`proseOf`), for the avoided-words check. */
  prose?: string
  requirements: Citation[]
  /** The ids of its `<Shot>` tags. */
  shots: string[]
  /** The keys of its `<Ui>` tags. */
  uiKeys: string[]
  /** How many `<Plus />` marks it has (`plusMarksIn`); none when left out. */
  plusMarks?: number
  /** Its Markdown links to the Kotivalo Plus page (`plusLinksIn`). */
  plusLinks?: string[]
}

export interface Exclusion {
  spec: string
  name: string
  reason: string
}

export type ProblemKind =
  | 'stale'
  | 'unknown'
  | 'bad_hash'
  | 'uncovered'
  | 'no_reason'
  | 'contradiction'
  | 'missing_shot'
  | 'ui_name'
  | 'avoided_word'
  | 'missing_translation'
  | 'no_finnish_page'
  | 'translation_requirements'
  | 'plus_mark_missing'
  | 'plus_link'

export interface Problem {
  kind: ProblemKind
  spec: string
  name: string
  page?: string
  message: string
}

export interface GuideInput {
  /** The main specs. */
  main: Requirement[]
  /** The main specs with the active changes' deltas applied. */
  withChanges: Requirement[]
  pages: GuidePage[]
  exclusions: Exclusion[]
  /** The ids the capture scripts save. */
  savedShots: string[]
  /** The messages of each language, which the pages' `<Ui>` names come from. */
  messages: Partial<Record<GuideLanguage, Messages>>
  /** The term bank, for the avoided words; none checks nothing. */
  terms?: AvoidBank
  /** The languages every Finnish page must also have; none by default. */
  translations?: GuideLanguage[]
}

export interface GuideReport {
  /** Failures. */
  problems: Problem[]
  /**
   * What an active change leaves to do before its archive: requirements it
   * adds that no page covers, and citations of the text it renames, removes
   * or modifies. Reported, not failing, so the change's proposal commit
   * passes; the archive commit fails if they are still there.
   */
  pending: Problem[]
}

const HASH = /^[0-9a-f]{12}$/

/** The requirements' specs whose pages describe a Plus feature. */
const PLUS_SPECS = ['plus', 'reminders']

/**
 * The pages that present Plus or list the pages, by slug in every language:
 * the Plus page itself and the front page's list link to it in Markdown.
 */
export const PLUS_MARK_EXEMPT = ['kotivalo-plus', 'index']

const PLUS_TAG = /<Plus\b/g
const PLUS_LINK =
  /\[[^\]]*\]\((\/(?:(?:sv|en)\/)?kotivalo-plus(?:[/#][^)]*)?)\)/g

/** How many `<Plus />` marks a page's source has. */
export function plusMarksIn(source: string): number {
  return [...source.matchAll(PLUS_TAG)].length
}

/** The targets of a page's Markdown links to the Kotivalo Plus page. */
export function plusLinksIn(source: string): string[] {
  return [...source.matchAll(PLUS_LINK)].map((m) => m[1])
}

/** A page's slug without its language folder or extension. */
function slugOf(page: string): string {
  return page.replace(/^(?:sv|en)[\\/]/, '').replace(/\.mdx?$/, '')
}

const key = (spec: string, name: string) => `${spec}\u0000${name}`

function index(requirements: Requirement[]): Map<string, Requirement> {
  return new Map(requirements.map((r) => [key(r.capability, r.name), r]))
}

export function checkGuide(input: GuideInput): GuideReport {
  const main = index(input.main)
  const changed = index(input.withChanges)
  const problems: Problem[] = []
  const pending: Problem[] = []

  const cited = new Set<string>()
  for (const page of input.pages) {
    for (const c of page.requirements) {
      const id = key(c.spec, c.name)
      cited.add(id)
      if (typeof c.hash !== 'string' || !HASH.test(c.hash)) {
        problems.push({
          kind: 'bad_hash',
          spec: c.spec,
          name: c.name,
          page: page.page,
          message: `${page.page} cites ${c.spec} "${c.name}" with the hash ${String(c.hash)}, not 12 hex digits in quotes`,
        })
        continue
      }
      const before = main.get(id)
      const after = changed.get(id)
      const mainHash = before && requirementHash(before.block)
      const changedHash = after && requirementHash(after.block)
      if (mainHash === undefined && changedHash === undefined) {
        problems.push({
          kind: 'unknown',
          spec: c.spec,
          name: c.name,
          page: page.page,
          message: `${page.page} cites ${c.spec} "${c.name}", which no spec has`,
        })
      } else if (c.hash !== mainHash && c.hash !== changedHash) {
        problems.push({
          kind: 'stale',
          spec: c.spec,
          name: c.name,
          page: page.page,
          message: `${page.page} cites an old text of ${c.spec} "${c.name}" (now ${changedHash ?? mainHash ?? ''})`,
        })
      } else if (changedHash === undefined) {
        pending.push({
          kind: 'stale',
          spec: c.spec,
          name: c.name,
          page: page.page,
          message: `${page.page} cites ${c.spec} "${c.name}", which an active change removes or renames: update the page before the archive`,
        })
      } else if (c.hash !== changedHash) {
        pending.push({
          kind: 'stale',
          spec: c.spec,
          name: c.name,
          page: page.page,
          message: `${page.page} cites the main text of ${c.spec} "${c.name}", which an active change modifies: cite ${changedHash} before the archive`,
        })
      }
    }
    const language = page.language ?? 'fi'
    for (const uiKey of page.uiKeys) {
      try {
        uiText(input.messages[language] ?? {}, uiKey)
      } catch (error) {
        problems.push({
          kind: 'ui_name',
          spec: '',
          name: uiKey,
          page: page.page,
          message: `${page.page}: ${error instanceof Error ? error.message : String(error)}`,
        })
      }
    }
    for (const found of avoidedWords(
      page.prose ?? '',
      language,
      input.terms ?? {},
    )) {
      problems.push({
        kind: 'avoided_word',
        spec: '',
        name: found.word,
        page: page.page,
        message: `${page.page} says "${found.word}", which the term bank avoids; use "${found.use}" (term ${found.termId})`,
      })
    }
    problems.push(...plusMarkProblems(page))
    const saved = new Set(input.savedShots)
    for (const id of page.shots) {
      if (!saved.has(id)) {
        problems.push({
          kind: 'missing_shot',
          spec: '',
          name: id,
          page: page.page,
          message: `${page.page} shows the screenshot "${id}", which no capture script saves`,
        })
      }
    }
  }

  const excluded = new Set<string>()
  for (const e of input.exclusions) {
    const id = key(e.spec, e.name)
    excluded.add(id)
    if (!main.has(id) && !changed.has(id)) {
      problems.push({
        kind: 'unknown',
        spec: e.spec,
        name: e.name,
        message: `not-in-guide.json lists ${e.spec} "${e.name}", which no spec has`,
      })
      continue
    }
    // A hand-written entry may leave the key out.
    if (((e.reason as string | undefined) ?? '').trim() === '') {
      problems.push({
        kind: 'no_reason',
        spec: e.spec,
        name: e.name,
        message: `not-in-guide.json lists ${e.spec} "${e.name}" without a reason`,
      })
    }
    if (cited.has(id)) {
      problems.push({
        kind: 'contradiction',
        spec: e.spec,
        name: e.name,
        message: `${e.spec} "${e.name}" is both cited by a page and listed in not-in-guide.json`,
      })
    }
  }

  for (const r of input.main) {
    const id = key(r.capability, r.name)
    // One that an active change removes or renames is checked as the change
    // leaves it: its pages are reported as pending above, and once they cite
    // the change's text the archive commit passes too.
    if (changed.has(id) && !cited.has(id) && !excluded.has(id)) {
      problems.push({
        kind: 'uncovered',
        spec: r.capability,
        name: r.name,
        message: `${r.capability} "${r.name}" is neither cited by a page nor listed in not-in-guide.json`,
      })
    }
  }
  for (const r of input.withChanges) {
    const id = key(r.capability, r.name)
    if (!main.has(id) && !cited.has(id) && !excluded.has(id)) {
      pending.push({
        kind: 'uncovered',
        spec: r.capability,
        name: r.name,
        message: `${r.capability} "${r.name}" is added by an active change and not covered yet`,
      })
    }
  }

  problems.push(...pairingProblems(input.pages, input.translations ?? []))

  return { problems, pending }
}

/**
 * A page about a Plus feature has the Plus mark, and a link to the Kotivalo
 * Plus page is the mark, not a Markdown link (openspec: user-guide, "Plus
 * features are marked in the guide").
 */
function plusMarkProblems(page: GuidePage): Problem[] {
  if (PLUS_MARK_EXEMPT.includes(slugOf(page.page))) {
    return []
  }
  const problems: Problem[] = []
  const plusCitation = page.requirements.find((c) =>
    PLUS_SPECS.includes(c.spec),
  )
  if (plusCitation !== undefined && (page.plusMarks ?? 0) === 0) {
    problems.push({
      kind: 'plus_mark_missing',
      spec: plusCitation.spec,
      name: plusCitation.name,
      page: page.page,
      message: `${page.page} cites ${plusCitation.spec} "${plusCitation.name}" and has no <Plus /> mark: put one after the heading or at the start of the paragraph about the Plus feature`,
    })
  }
  for (const target of page.plusLinks ?? []) {
    problems.push({
      kind: 'plus_link',
      spec: '',
      name: target,
      page: page.page,
      message: `${page.page} links to the Kotivalo Plus page with a Markdown link (${target}): use <Plus /> in its place`,
    })
  }
  return problems
}

/**
 * The guide in Swedish and English: every Finnish page has a page of the same
 * name in each language of `translations`, every translation has a Finnish
 * page, and a translation cites the same requirements as its Finnish page.
 */
function pairingProblems(
  pages: GuidePage[],
  translations: GuideLanguage[],
): Problem[] {
  const problems: Problem[] = []
  const finnish = new Map(
    pages.filter((p) => (p.language ?? 'fi') === 'fi').map((p) => [p.page, p]),
  )
  const translated = new Set(pages.map((p) => p.page))
  for (const name of finnish.keys()) {
    for (const language of translations) {
      const path = `${language}/${name}`
      if (!translated.has(path)) {
        problems.push({
          kind: 'missing_translation',
          spec: '',
          name: path,
          page: path,
          message: `${path} is missing: every Finnish page has a translation in ${language}`,
        })
      }
    }
  }
  for (const page of pages) {
    const language = page.language ?? 'fi'
    if (language === 'fi') {
      continue
    }
    const name = page.page.slice(language.length + 1)
    const original = finnish.get(name)
    if (original === undefined) {
      problems.push({
        kind: 'no_finnish_page',
        spec: '',
        name: page.page,
        page: page.page,
        message: `${page.page} has no Finnish page ${name}`,
      })
      continue
    }
    const cites = (p: GuidePage) =>
      new Set(p.requirements.map((c) => key(c.spec, c.name)))
    const mine = cites(page)
    const theirs = cites(original)
    const describe = (id: string) => {
      const [spec, requirement] = id.split('\u0000')
      return `${spec} "${requirement}"`
    }
    for (const id of theirs) {
      if (!mine.has(id)) {
        const [spec, requirement] = id.split('\u0000')
        problems.push({
          kind: 'translation_requirements',
          spec,
          name: requirement,
          page: page.page,
          message: `${page.page} doesn't cite ${describe(id)}, which ${name} cites`,
        })
      }
    }
    for (const id of mine) {
      if (!theirs.has(id)) {
        const [spec, requirement] = id.split('\u0000')
        problems.push({
          kind: 'translation_requirements',
          spec,
          name: requirement,
          page: page.page,
          message: `${page.page} cites ${describe(id)}, which ${name} doesn't`,
        })
      }
    }
  }
  return problems
}
