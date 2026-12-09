// The guide's drift check (openspec/changes/archive/2026-11-29-add-user-guide, design.md,
// decision 3, and add-guide-translations): in every language (Finnish at the
// root, sv/ and en/), the pages' requirement hashes against the specs, the
// requirements no page covers, each page's <Ui> keys against its language's
// messages, the term bank's avoided words, and the pairing of every Finnish
// page with its Swedish and English page. Reads files only; no build.
//
// Usage: pnpm guide:check [--json]
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { parse } from 'yaml'
import { shotIdsSaved, shotIdsShown } from '../docs/guide/lib/shots.ts'
import type { Messages } from '../docs/guide/lib/ui-text.ts'
import { proseOf, type GuideLanguage } from './guide/avoided.ts'
import { termBankSchema } from './terms/term-bank.ts'
import {
  activeChanges,
  readSpecs,
  ROOT,
  withChanges,
} from './traceability/files.ts'
import {
  checkGuide,
  type Citation,
  type Exclusion,
  type GuidePage,
  plusLinksIn,
  plusMarksIn,
} from './guide/check.ts'

const GUIDE = join(ROOT, 'docs/guide')
const PAGES = join(GUIDE, 'src/content/docs')
const CAPTURE = join(GUIDE, 'capture')

function filesUnder(dir: string, suffix: string): string[] {
  if (!existsSync(dir)) {
    return []
  }
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((d) => d.isFile() && d.name.endsWith(suffix))
    .map((d) => join(d.parentPath, d.name))
    .sort()
}

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---/
const UI_TAG = /<Ui\b[^>]*?\bkey=["']([^"']+)["']/g

const LANGUAGES: GuideLanguage[] = ['fi', 'sv', 'en']

/** The language of a page by its folder: `sv/`, `en/`, else Finnish. */
function languageOf(page: string): GuideLanguage {
  const folder = page.split(sep)[0]
  return folder === 'sv' || folder === 'en' ? folder : 'fi'
}

function readPage(file: string): GuidePage {
  const source = readFileSync(file, 'utf8')
  const match = FRONTMATTER.exec(source)
  const data = (match ? parse(match[1]) : {}) as {
    requirements?: Citation[]
  } | null
  const page = relative(PAGES, file)
  return {
    page,
    language: languageOf(page),
    prose: proseOf(source),
    requirements: data?.requirements ?? [],
    shots: shotIdsShown(source),
    uiKeys: [...source.matchAll(UI_TAG)].map((m) => m[1]),
    plusMarks: plusMarksIn(source),
    plusLinks: plusLinksIn(source),
  }
}

function readExclusions(): Exclusion[] {
  const file = join(GUIDE, 'not-in-guide.json')
  return existsSync(file)
    ? (JSON.parse(readFileSync(file, 'utf8')) as Exclusion[])
    : []
}

const main = readSpecs()
const report = checkGuide({
  main: [...main.values()].flat(),
  withChanges: withChanges(main, activeChanges()),
  pages: filesUnder(PAGES, '.mdx').map(readPage),
  exclusions: readExclusions(),
  messages: Object.fromEntries(
    LANGUAGES.map((language) => [
      language,
      JSON.parse(
        readFileSync(join(ROOT, `messages/${language}.json`), 'utf8'),
      ) as Messages,
    ]),
  ),
  translations: ['sv', 'en'],
  terms: termBankSchema.parse(
    JSON.parse(readFileSync(join(ROOT, 'i18n/terms.json'), 'utf8')),
  ),
  savedShots: filesUnder(CAPTURE, '.capture.ts').flatMap((f) =>
    shotIdsSaved(readFileSync(f, 'utf8')),
  ),
})

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(report, null, 2))
} else {
  for (const p of report.pending) {
    console.log(`· pending: ${p.message}`)
  }
  for (const p of report.problems) {
    console.error(`✗ ${p.kind}: ${p.message}`)
  }
  if (report.problems.length === 0) {
    console.log('Guide: no drift.')
  }
}
process.exit(report.problems.length > 0 ? 1 : 0)
