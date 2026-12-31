// Every OpenSpec proposal says what is new (openspec: whats-new, "Every
// proposal says what is new"): reading the section, and comparing it with the
// app's list once the change is archived. Pure; the files are read by
// scripts/check-news.ts.

/** Changes archived before this day are from before the check. */
const FIRST_DAY = '2027-01-01'

export interface Proposal {
  /** The change's directory: `add-x`, or `2027-01-15-add-x` once archived. */
  change: string
  /** The day it was archived; undefined for an active change. */
  archivedOn?: string
  markdown: string
}

export interface ListedEntry {
  id: string
  size: 'big' | 'improvement'
}

export interface NewsInput {
  proposals: readonly Proposal[]
  entries: readonly ListedEntry[]
  /** `messages/fi.json`. */
  messages: Record<string, unknown>
  /** ISO date. */
  today: string
}

export interface NewsResult {
  /** What fails the check. */
  problems: string[]
  /** What an active change still has to do. */
  pending: string[]
}

type Section =
  | { size: 'none' }
  | { size: 'improvement'; entry: string; text: string }
  | { size: 'big'; entry: string; title: string; text: string }

const oneSpace = (text: string) => text.replace(/\s+/g, ' ').trim()

/** The lines under each `## What's new` heading, one list per heading. */
function sections(markdown: string): string[][] {
  const found: string[][] = []
  let inside: string[] | undefined
  for (const line of markdown.split(/\r?\n/)) {
    if (line.startsWith('## ')) {
      inside = /^## What's new\s*$/.test(line) ? [] : undefined
      if (inside) {
        found.push(inside)
      }
    } else {
      inside?.push(line)
    }
  }
  return found
}

/**
 * The `**Name:** value` lines. A value goes on over the following lines up to
 * a blank one or the next name.
 */
function fields(lines: readonly string[]): Map<string, string> {
  const found = new Map<string, string>()
  let name: string | undefined
  for (const line of lines) {
    const match = /^\*\*([A-Za-z]+):\*\*(.*)$/.exec(line)
    if (match) {
      name = match[1]
      found.set(name, oneSpace(match[2]))
    } else if (line.trim() === '') {
      name = undefined
    } else if (name !== undefined) {
      found.set(name, oneSpace(`${found.get(name) ?? ''} ${line}`))
    }
  }
  return found
}

/** The proposal's section, or what is wrong with it. */
export function readSection(markdown: string): Section | string {
  const found = sections(markdown)
  const lines = found.at(0)
  if (!lines) {
    return "has no section `## What's new`"
  }
  if (found.length > 1) {
    return "has more than one section `## What's new`"
  }
  const values = fields(lines)
  const size = values.get('Size')
  if (!size) {
    return 'has no line `**Size:**`'
  }
  if (size === 'none' || size.startsWith('none:')) {
    return size.slice('none:'.length).trim() === ''
      ? 'says `none` without a reason: `**Size:** none: <reason>`'
      : { size: 'none' }
  }
  if (size !== 'big' && size !== 'improvement') {
    return `has the unknown size \`${size}\`: big, improvement or none: <reason>`
  }
  const entry = (values.get('Entry') ?? '').replaceAll('`', '')
  const title = values.get('Title') ?? ''
  const text = values.get('Text') ?? ''
  const missing = [
    ...(entry ? [] : ['`**Entry:**`']),
    ...(size === 'big' && !title ? ['`**Title:**`'] : []),
    ...(text ? [] : ['`**Text:**`']),
  ]
  if (missing.length > 0) {
    return `has no line ${missing.join(', ')}`
  }
  return size === 'big' ? { size, entry, title, text } : { size, entry, text }
}

/** The day a year after `day`; only compared as text, so 29.2. is fine. */
function yearAfter(day: string): string {
  return `${String(Number(day.slice(0, 4)) + 1)}${day.slice(4)}`
}

/** How the list and the messages differ from what the proposal says. */
function differences(
  section: Exclude<Section, { size: 'none' }>,
  input: NewsInput,
  archivedOn: string | undefined,
): string[] {
  const entry = input.entries.find((e) => e.id === section.entry)
  if (!entry) {
    // An old entry may be cut from the list.
    return archivedOn !== undefined && input.today > yearAfter(archivedOn)
      ? []
      : [`the entry \`${section.entry}\` is not in the list`]
  }
  if (entry.size !== section.size) {
    return [
      `the entry \`${section.entry}\` is \`${entry.size}\` in the list and \`${section.size}\` in the proposal`,
    ]
  }
  const key = `whats_new_${section.entry.replaceAll('-', '_')}`
  const texts = [
    ...(section.size === 'big'
      ? [{ name: 'title', key: `${key}_title`, proposed: section.title }]
      : []),
    { name: 'text', key: `${key}_text`, proposed: section.text },
  ]
  return texts.flatMap(({ name, key, proposed }) => {
    const value = input.messages[key]
    const message = typeof value === 'string' ? oneSpace(value) : ''
    return message === proposed
      ? []
      : [
          `the ${name} of \`${section.entry}\` differs (change the message or the proposal)\n    proposal: ${proposed}\n    ${key}: ${message || '(missing)'}`,
        ]
  })
}

export function checkNews(input: NewsInput): NewsResult {
  const result: NewsResult = { problems: [], pending: [] }
  for (const { change, archivedOn, markdown } of input.proposals) {
    if (archivedOn !== undefined && archivedOn < FIRST_DAY) {
      continue
    }
    const section = readSection(markdown)
    if (typeof section === 'string') {
      result.problems.push(`${change}: ${section}`)
    } else if (section.size !== 'none') {
      const list = archivedOn === undefined ? result.pending : result.problems
      list.push(
        ...differences(section, input, archivedOn).map(
          (difference) => `${change}: ${difference}`,
        ),
      )
    }
  }
  return result
}
