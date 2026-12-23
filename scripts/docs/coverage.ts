// The test coverage page (#147): the table per area from `pnpm
// test:coverage` (scripts/coverage/summary.ts, the same as CI's job summary)
// and a link to Istanbul's HTML report, copied beside the site's pages.
import { coverageTable, type FileSummary } from '../coverage/summary.ts'
import { page } from './markdown.ts'

/** Where the HTML report is served on the site. */
export const COVERAGE_PATH = '/coverage/'

export function coveragePage(
  report: Record<string, FileSummary> | undefined,
): string {
  const body =
    report === undefined
      ? 'No coverage report was found. Run `pnpm test:coverage` before `pnpm docs:generate`.'
      : [
          `Vitest's three projects (unit, component, Workers) measured together with Istanbul over \`src/\`, generated code and tests left out. CI fails under the floor in \`vitest.config.ts\` (\`thresholds\`). The [full HTML report](${COVERAGE_PATH}index.html) shows each file line by line.`,
          '',
          // The table's own heading is a level-2 one, as in CI's job summary.
          coverageTable(report),
        ].join('\n')
  return page(
    {
      title: 'Test coverage',
      description:
        "Vitest's line, statement, function and branch coverage per area of src/.",
      order: 6,
    },
    body,
  )
}
