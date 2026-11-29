// The coverage table for CI's job summary, from Istanbul's json-summary
// report: the total, then each area of `src/` (a feature folder, `lib`,
// `server/<part>`, `components`, `routes`, …).

export interface Counts {
  total: number
  covered: number
}

export interface FileSummary {
  lines: Counts
  statements: Counts
  functions: Counts
  branches: Counts
}

const METRICS = ['lines', 'statements', 'functions', 'branches'] as const

/** The area a file belongs to, e.g. `features/properties` or `lib`. */
export function areaOf(path: string): string {
  const parts = path.split(/[\\/]/)
  const src = parts.lastIndexOf('src')
  const rest = parts.slice(src + 1)
  if (rest.length === 1) {
    return '(src)'
  }
  const [first = '', second = ''] = rest
  return (first === 'features' || first === 'server') && rest.length > 2
    ? `${first}/${second}`
    : first
}

function percent({ total, covered }: Counts): string {
  return total === 0 ? '–' : `${((covered / total) * 100).toFixed(1)} %`
}

function add(into: FileSummary, file: FileSummary): void {
  for (const metric of METRICS) {
    into[metric].total += file[metric].total
    into[metric].covered += file[metric].covered
  }
}

function empty(): FileSummary {
  return {
    lines: { total: 0, covered: 0 },
    statements: { total: 0, covered: 0 },
    functions: { total: 0, covered: 0 },
    branches: { total: 0, covered: 0 },
  }
}

/** A Markdown table: the total, then the areas in alphabetical order. */
export function coverageTable(report: Record<string, FileSummary>): string {
  const areas = new Map<string, FileSummary>()
  for (const [path, file] of Object.entries(report)) {
    if (path === 'total') {
      continue
    }
    const area = areaOf(path)
    const summary = areas.get(area) ?? empty()
    add(summary, file)
    areas.set(area, summary)
  }
  const row = (name: string, s: FileSummary) =>
    `| ${name} | ${METRICS.map((m) => percent(s[m])).join(' | ')} |`
  const total = report.total
  return [
    '## Vitest coverage',
    '',
    '| Area | Lines | Statements | Functions | Branches |',
    '| --- | ---: | ---: | ---: | ---: |',
    row('**Total**', total),
    ...[...areas.keys()]
      .sort()
      .map((area) => row(area, areas.get(area) ?? empty())),
    '',
  ].join('\n')
}
