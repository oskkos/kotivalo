// Prints the coverage table (Markdown) from coverage/coverage-summary.json,
// written by `pnpm test:coverage`. CI appends it to the job summary.
import { readFileSync } from 'node:fs'
import { coverageTable, type FileSummary } from './coverage/summary.ts'

const report = JSON.parse(
  readFileSync('coverage/coverage-summary.json', 'utf8'),
) as Record<string, FileSummary>
process.stdout.write(coverageTable(report))
