// Spec-to-test traceability (CLAUDE.md, "Specs and tests"): every OpenSpec
// scenario has a test, every requirement has a Playwright test or a recorded
// reason. Tests are listed by Vitest and Playwright without running them.
//
// The main specs (openspec/specs/) block. Active changes are reported as
// pending, so a proposal can be committed before its tests; archiving the
// change moves its specs into the main specs, where they block. A main-spec
// gap that an active change removes (a scenario it drops or renames) doesn't
// block, so the implementation can land before the archive. A change
// whose tasks are all done but that is not archived blocks too.
//
// Usage: pnpm check:traceability
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { allTasksDone } from './traceability/changes.ts'
import {
  blockingProblems,
  check,
  pendingProblems,
} from './traceability/check.ts'
import {
  activeChanges,
  CHANGES,
  readSpecs,
  withChanges,
} from './traceability/files.ts'
import { listTests } from './traceability/tests.ts'

/** Changes whose tasks are all checked: they should have been archived. */
function unarchivedDoneChanges(changes: string[]): string[] {
  return changes.filter((change) => {
    const tasks = join(CHANGES, change, 'tasks.md')
    return existsSync(tasks) && allTasksDone(readFileSync(tasks, 'utf8'))
  })
}

const mainSpecs = readSpecs()
const changes = activeChanges()
const requirements = [...mainSpecs.values()].flat()
const tests = listTests()
const mainProblems = check(requirements, tests)
const changedProblems = check(withChanges(mainSpecs, changes), tests)
const problems = blockingProblems(mainProblems, changedProblems)
const pending = pendingProblems(mainProblems, changedProblems)
const superseded = mainProblems.length - problems.length
const unarchived = unarchivedDoneChanges(changes)

const scenarios = requirements.reduce((n, r) => n + r.scenarios.length, 0)
console.log(
  `Traceability: ${String(requirements.length)} requirements, ${String(scenarios)} scenarios, ${String(tests.length)} tests.`,
)
if (pending.length > 0) {
  console.log(
    `\nPending in active changes (${changes.join(', ')}), not blocking until archived:`,
  )
  for (const p of pending) {
    console.log(`  · ${p.capability} › ${p.requirement}: ${p.message}`)
  }
  console.log('')
}
if (superseded > 0) {
  console.log(
    `${String(superseded)} main-spec gap(s) removed by active changes, not blocking.\n`,
  )
}
for (const change of unarchived) {
  console.error(
    `✗ change "${change}" has every task done but is not archived: run openspec archive ${change}`,
  )
}
for (const p of problems) {
  console.error(`✗ ${p.capability} › ${p.requirement}: ${p.message}`)
}
const blocking = problems.length + unarchived.length
if (blocking > 0) {
  console.error(`\n${String(blocking)} problem(s).`)
  process.exit(1)
}
console.log('✓ Every scenario has a test and every requirement is covered.')
