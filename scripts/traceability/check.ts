import type { Requirement } from './spec.ts'

export type Runner = 'vitest' | 'playwright'

/** One test, as listed by its runner. Skipped and todo tests are not listed. */
export interface TestCase {
  runner: Runner
  /** Titles from the outermost describe to the test itself; joined with
   * " > " when matching. */
  titlePath: string[]
  file: string
}

export interface Problem {
  capability: string
  requirement: string
  message: string
}

// Vitest lists a test as one name joined with " > ", so a title that contains
// " > " can't be split back reliably. Matching is done on the joined path.
const SEP = ' > '

/** describe(requirement) at any level, with a describe or test inside it. */
export function underRequirement(test: TestCase, requirement: string) {
  const path = test.titlePath.join(SEP)
  return (
    path.startsWith(requirement + SEP) || path.includes(SEP + requirement + SEP)
  )
}

/** test(scenario) somewhere inside describe(requirement). */
export function covers(test: TestCase, requirement: string, scenario: string) {
  return (
    test.titlePath.join(SEP).endsWith(SEP + scenario) &&
    underRequirement(test, requirement)
  )
}

/**
 * Every scenario needs a test, and every requirement needs a Playwright test
 * or a recorded reason. Tests without a spec counterpart are allowed.
 */
export function check(
  requirements: Requirement[],
  tests: TestCase[],
): Problem[] {
  const problems: Problem[] = []
  const problem = (r: Requirement, message: string) =>
    problems.push({ capability: r.capability, requirement: r.name, message })

  const seen = new Map<string, string>()
  for (const r of requirements) {
    const other = seen.get(r.name)
    if (other !== undefined) {
      problem(
        r,
        `requirement name is also used in "${other}"; names must be unique because tests match them by name`,
      )
    }
    seen.set(r.name, r.capability)

    if (r.scenarios.length === 0) {
      problem(r, 'requirement has no scenarios')
    }
    for (const scenario of r.scenarios) {
      if (!tests.some((t) => covers(t, r.name, scenario))) {
        problem(
          r,
          `scenario "${scenario}" has no test: add test('${scenario}') inside describe('${r.name}')`,
        )
      }
    }

    if (r.noPlaywrightReason !== undefined) {
      if (r.noPlaywrightReason === '') {
        problem(r, '"**No Playwright test:**" needs a reason')
      }
    } else if (
      !tests.some(
        (t) => t.runner === 'playwright' && underRequirement(t, r.name),
      )
    ) {
      problem(
        r,
        `no Playwright test: add test.describe('${r.name}') in e2e/, or record why with "**No Playwright test:** <reason>"`,
      )
    }
  }
  return problems
}

const key = (p: Problem) =>
  `${p.capability}\u0000${p.requirement}\u0000${p.message}`

/**
 * Problems that come only from active changes: in `withChanges` (main specs
 * with the changes' deltas applied) but not in `main`. They don't block until
 * the change is archived into the main specs.
 */
export function pendingProblems(
  main: Problem[],
  withChanges: Problem[],
): Problem[] {
  const blocking = new Set(main.map(key))
  return withChanges.filter((p) => !blocking.has(key(p)))
}

/**
 * Problems of the main specs that remain once the active changes' deltas
 * are applied. A gap an active change takes away (a scenario it removes or
 * renames) doesn't block: the change's own tests replace it, and its archive
 * makes the main specs agree.
 */
export function blockingProblems(
  main: Problem[],
  withChanges: Problem[],
): Problem[] {
  const remaining = new Set(withChanges.map(key))
  return main.filter((p) => remaining.has(key(p)))
}
