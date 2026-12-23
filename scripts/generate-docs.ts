// Writes the developer reference's pages (#147) into
// docs/developer/src/content/docs/{reference,specs}/ and copies the coverage
// report from `pnpm test:coverage` (coverage/) to docs/developer/public/,
// all gitignored: the site is built from them by `pnpm docs:build`. The pages
// are built by pure functions in scripts/docs/; this file only reads the
// inputs and writes. The specs pages list the tests with Vitest and
// Playwright, without running them.
//
// Usage: pnpm docs:generate
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join, relative } from 'node:path'
import type { FileSummary } from './coverage/summary.ts'
import { architecturePage, findDependencies } from './docs/architecture.ts'
import { coveragePage } from './docs/coverage.ts'
import { figures, growthPage, isMeasured } from './docs/growth.ts'
import {
  changes,
  commits,
  filesAt,
  isShallow,
  weeklyPoints,
} from './docs/history.ts'
import { findLogCalls, logEvents, logEventsPage } from './docs/logs.ts'
import { parseReasons, reasonsPage, type Messages } from './docs/reasons.ts'
import { findRoutes, findServerFunctions, routesPage } from './docs/routes.ts'
import { parseSchema, schemaPage } from './docs/schema.ts'
import type { SourceFile } from './docs/source.ts'
import { TERM_BANK, termWeek, termsPage } from './docs/terms.ts'
import {
  capabilityCounts,
  capabilityPage,
  specsIndexPage,
} from './docs/specs.ts'
import { readSpecs } from './traceability/files.ts'
import { readTermBank } from './terms/term-bank.ts'
import { listTests } from './traceability/tests.ts'

const ROOT = join(import.meta.dirname, '..')
const SITE = join(ROOT, 'docs/developer')
const DOCS = join(SITE, 'src/content/docs')
const COVERAGE = join(ROOT, 'coverage')

const read = (file: string) => readFileSync(join(ROOT, file), 'utf8')

/** The app's TypeScript files under src/, as paths from the root. */
function appSources(): SourceFile[] {
  return readdirSync(join(ROOT, 'src'), {
    recursive: true,
    withFileTypes: true,
  })
    .filter((d) => d.isFile() && /\.tsx?$/.test(d.name))
    .map((d) => relative(ROOT, join(d.parentPath, d.name)))
    .sort()
    .map((path) => ({ path, text: read(path) }))
}

const sources = appSources()

// The trends need the whole history, which a default CI checkout leaves out.
const points = isShallow() ? undefined : weeklyPoints(commits())

const json = (file: string): unknown => JSON.parse(read(file))

const pages: Record<string, () => string> = {
  'reference/architecture': () => architecturePage(findDependencies(sources)),
  'reference/schema': () =>
    schemaPage(parseSchema(read('src/server/db/schema.ts'))),
  'reference/log-events': () => logEventsPage(logEvents(findLogCalls(sources))),
  'reference/routes': () =>
    routesPage(findRoutes(sources), findServerFunctions(sources)),
  'reference/reasons': () =>
    reasonsPage(
      parseReasons({
        path: 'src/lib/reasons.ts',
        text: read('src/lib/reasons.ts'),
      }),
      {
        fi: json('messages/fi.json'),
        sv: json('messages/sv.json'),
        en: json('messages/en.json'),
      } as Messages,
    ),
  'reference/coverage': () =>
    coveragePage(
      existsSync(join(COVERAGE, 'coverage-summary.json'))
        ? (json('coverage/coverage-summary.json') as Record<
            string,
            FileSummary
          >)
        : undefined,
    ),
  'reference/growth': () =>
    growthPage({
      files: filesAt('HEAD'),
      history: points && {
        weeks: points.map(({ date, sha }) =>
          figures(date, filesAt(sha, isMeasured)),
        ),
        changes: changes(),
      },
    }),
  'reference/terms': () =>
    termsPage(
      readTermBank(),
      points?.flatMap(({ date, sha }) =>
        filesAt(sha, (path) => path === TERM_BANK).map((file) =>
          termWeek(date, file.text),
        ),
      ),
    ),
}

const specs = readSpecs()
const tests = listTests()
pages['specs/index'] = () =>
  specsIndexPage(
    [...specs].map(([capability, requirements]) =>
      capabilityCounts(capability, requirements, tests),
    ),
  )
for (const [capability, requirements] of specs) {
  pages[`specs/${capability}`] = () =>
    capabilityPage(capability, requirements, tests)
}

for (const dir of ['reference', 'specs']) {
  rmSync(join(DOCS, dir), { recursive: true, force: true })
  mkdirSync(join(DOCS, dir), { recursive: true })
}
for (const [name, build] of Object.entries(pages)) {
  writeFileSync(join(DOCS, `${name}.md`), build())
  console.log(`✓ ${name}.md`)
}

// Istanbul's HTML report, served at /coverage/ (docs/coverage.ts).
rmSync(join(SITE, 'public/coverage'), { recursive: true, force: true })
if (existsSync(join(COVERAGE, 'index.html'))) {
  cpSync(COVERAGE, join(SITE, 'public/coverage'), { recursive: true })
  console.log('✓ public/coverage/')
} else {
  console.log('· no coverage report: run pnpm test:coverage first')
}
