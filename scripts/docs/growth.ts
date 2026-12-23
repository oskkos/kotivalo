// The code and growth page: how much code there is and where, how much of it
// is written more than once, which files change and get fixed the most, and
// how these have grown a week at a time. Figures to look at, not limits:
// nothing fails on them.
import { areaOf } from '../coverage/summary.ts'
import { parseSpec } from '../traceability/spec.ts'
import { lineChart } from './chart.ts'
import { RUN, duplication } from './duplication.ts'
import type { Change } from './history.ts'
import { cell, page, sourceLink, table } from './markdown.ts'
import { isAppSource, type SourceFile } from './source.ts'

const LARGEST = 15
const MOST_FIXED = 15
const PAIRS = 10

const TESTS = 'Tests (Vitest)'
const E2E = 'Tests (Playwright)'
const APP = 'App (`src/`)'

/** The parts of the repository, in order; a file belongs to the first. */
const PARTS: [name: string, match: (path: string) => boolean][] = [
  [
    'Generated files',
    (path) =>
      /^(pnpm-lock\.yaml|worker-configuration\.d\.ts|src\/routeTree\.gen\.ts)$/.test(
        path,
      ) || path.startsWith('migrations/'),
  ],
  [E2E, (path) => path.startsWith('e2e/')],
  [TESTS, (path) => /\.test\.tsx?$/.test(path) || path.startsWith('src/test/')],
  [APP, (path) => path.startsWith('src/')],
  [
    'Specs, archived changes',
    (path) => path.startsWith('openspec/changes/archive/'),
  ],
  ['Specs', (path) => path.startsWith('openspec/')],
  ['Messages and term bank', (path) => /^(messages|i18n)\//.test(path)],
  ['Guide and documentation', (path) => path.startsWith('docs/')],
  ['Scripts', (path) => path.startsWith('scripts/')],
]
const OTHER = 'Other (settings, workflows, …)'

export function partOf(path: string): string {
  return PARTS.find(([, match]) => match(path))?.[0] ?? OTHER
}

/** What a trend's point reads, so that the rest of the tree is left alone. */
export function isMeasured(path: string): boolean {
  return (
    /^(src|e2e)\//.test(path) ||
    /^openspec\/specs\/[^/]+\/spec\.md$/.test(path) ||
    path === 'messages/fi.json'
  )
}

export function lineCount(text: string): number {
  return text === '' ? 0 : text.replace(/\n$/, '').split('\n').length
}

/** The app's own code: `isAppSource` tells apart only the files of src/. */
const isApp = ({ path }: SourceFile) =>
  path.startsWith('src/') && isAppSource(path)

const lines = (files: readonly SourceFile[]) =>
  files.reduce((sum, file) => sum + lineCount(file.text), 0)

/** One week's figures. */
export interface Figures {
  date: string
  app: number
  tests: number
  /** The share of the app's lines that are part of a copy, in per cent. */
  copied: number
  requirements: number
  scenarios: number
  messages: number
}

export function figures(date: string, files: readonly SourceFile[]): Figures {
  const app = files.filter(isApp)
  const copies = duplication(app)
  const requirements = files
    .filter((file) => file.path.startsWith('openspec/specs/'))
    .flatMap((file) => parseSpec(file.text, file.path))
  const messages = files.find((file) => file.path === 'messages/fi.json')
  return {
    date,
    app: lines(app),
    tests: lines(
      files.filter((file) => [TESTS, E2E].includes(partOf(file.path))),
    ),
    copied: percent(copies.copied, copies.lines),
    requirements: requirements.length,
    scenarios: requirements.reduce((sum, r) => sum + r.scenarios.length, 0),
    messages: messages
      ? Object.keys(JSON.parse(messages.text) as object).filter(
          (key) => key !== '$schema',
        ).length
      : 0,
  }
}

const percent = (part: number, whole: number) =>
  whole === 0 ? 0 : Math.round((part / whole) * 1000) / 10

export interface Touched {
  path: string
  changes: number
  fixes: number
}

/** The files with the most `fix` commits, then the most commits. */
export function mostFixed(
  changes: readonly Change[],
  paths: readonly string[],
): Touched[] {
  const touched = new Map(
    paths.map((path) => [path, { path, changes: 0, fixes: 0 }]),
  )
  for (const { subject, files } of changes) {
    const fix = /^fix(\(|!|:)/.test(subject)
    for (const file of files) {
      const entry = touched.get(file)
      if (entry) {
        entry.changes++
        entry.fixes += fix ? 1 : 0
      }
    }
  }
  return [...touched.values()]
    .filter((entry) => entry.fixes > 0)
    .sort(
      (a, b) =>
        b.fixes - a.fixes ||
        b.changes - a.changes ||
        a.path.localeCompare(b.path),
    )
}

const number = (value: number) => value.toLocaleString('en-GB')

/** Lines and files per group, most lines first. */
function sizes(
  files: readonly SourceFile[],
  groupOf: (path: string) => string,
): string[][] {
  const groups = new Map<string, SourceFile[]>()
  for (const file of files) {
    const group = groupOf(file.path)
    groups.set(group, [...(groups.get(group) ?? []), file])
  }
  return [...groups]
    .map(([name, group]) => ({
      name,
      lines: lines(group),
      files: group.length,
    }))
    .sort((a, b) => b.lines - a.lines)
    .map((group) => [
      cell(group.name),
      number(group.lines),
      number(group.files),
    ])
}

function trends(weeks: readonly Figures[]): string[] {
  const dates = weeks.map((week) => week.date)
  const values = (key: Exclude<keyof Figures, 'date'>) =>
    weeks.map((week) => week[key])
  return [
    'A point a week, counted back from the newest commit.',
    '',
    lineChart('Lines of code', dates, [
      { name: 'App', values: values('app') },
      { name: 'Tests', values: values('tests') },
    ]),
    '',
    lineChart('Copied lines, % of the app', dates, [
      { name: 'Copied', values: values('copied') },
    ]),
    '',
    table(
      ['Date', 'App', 'Tests', 'Copied'],
      weeks.map((week) => [
        week.date,
        number(week.app),
        number(week.tests),
        `${week.copied.toFixed(1)}\u00a0%`,
      ]),
    ),
    '',
    lineChart('The product', dates, [
      { name: 'Requirements', values: values('requirements') },
      { name: 'Scenarios', values: values('scenarios') },
      { name: 'Messages', values: values('messages') },
    ]),
    '',
    table(
      ['Date', 'Requirements', 'Scenarios', 'Messages'],
      weeks.map((week) => [
        week.date,
        number(week.requirements),
        number(week.scenarios),
        number(week.messages),
      ]),
    ),
  ]
}

export const NO_HISTORY =
  'Git has only the latest commits here. Fetch the whole history (`git fetch --unshallow`) before `pnpm docs:generate`.'

export function growthPage(input: {
  /** Every text file of the repository as it is now. */
  files: readonly SourceFile[]
  /** Undefined when Git doesn't have the whole history. */
  history: { weeks: Figures[]; changes: Change[] } | undefined
}): string {
  const { files, history } = input
  const app = files.filter(isApp)
  const copies = duplication(app)
  const sizeOf = new Map(app.map((file) => [file.path, lineCount(file.text)]))
  const fixed = history ? mostFixed(history.changes, [...sizeOf.keys()]) : []
  return page(
    {
      title: 'Code and growth',
      description:
        'Lines of code, copied code, the files fixed most often, and how they have grown.',
      order: 7,
    },
    [
      'Figures to look at, not limits: no check fails on them. Lines include blank lines and comments unless said otherwise.',
      '',
      '## Trends',
      '',
      ...(history ? trends(history.weeks) : [NO_HISTORY]),
      '',
      '## Size',
      '',
      table(
        ['Part', 'Lines', 'Files'],
        [
          ...sizes(files, partOf),
          ['**Total**', number(lines(files)), number(files.length)],
        ],
      ),
      '',
      "### The app's areas",
      '',
      table(['Area', 'Lines', 'Files'], sizes(app, areaOf)),
      '',
      '### The largest files',
      '',
      table(
        ['File', 'Lines'],
        [...sizeOf]
          .sort((a, b) => b[1] - a[1])
          .slice(0, LARGEST)
          .map(([path, size]) => [sourceLink(path), number(size)]),
      ),
      '',
      '## Files fixed most often',
      '',
      'Commits that changed the file, and those of them of type `fix`. A renamed file counts from its new name on. A large file that is often fixed is the first one to look at.',
      '',
      history
        ? table(
            ['File', 'Fixes', 'Commits', 'Lines'],
            fixed
              .slice(0, MOST_FIXED)
              .map((entry) => [
                sourceLink(entry.path),
                number(entry.fixes),
                number(entry.changes),
                number(sizeOf.get(entry.path) ?? 0),
              ]),
          )
        : NO_HISTORY,
      '',
      '## Copied code',
      '',
      `Runs of at least ${String(RUN)} identical lines in the app's code, indentation, blank lines, comments and imports left out: ${number(copies.copied)} of ${number(copies.lines)} lines (${percent(copies.copied, copies.lines).toFixed(1)} %), every copy counted. The files that share the most:`,
      '',
      table(
        ['File', 'Shares with', 'Lines'],
        copies.pairs
          .slice(0, PAIRS)
          .map(({ files: [first, second], lines: shared }) => [
            sourceLink(first),
            sourceLink(second),
            number(shared),
          ]),
      ),
    ].join('\n'),
  )
}
