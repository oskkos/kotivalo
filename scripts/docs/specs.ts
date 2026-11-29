// The specs pages (#147): every capability, requirement and scenario of the
// main specs (openspec/specs/) with the tests that cover them, matched as
// `pnpm check:traceability` matches them (scripts/traceability/).
import {
  covers,
  underRequirement,
  type TestCase,
} from '../traceability/check.ts'
import type { Requirement } from '../traceability/spec.ts'
import { cell, code, page, slug, sourceLink, table } from './markdown.ts'

function testLink(t: TestCase): string {
  return `${t.runner === 'playwright' ? 'Playwright' : 'Vitest'} ${sourceLink(t.file)}`
}

/** The files of some tests, once each, in order. */
function testFiles(tests: TestCase[]): TestCase[] {
  const seen = new Set<string>()
  return tests.filter((t) => {
    const key = `${t.runner}\u0000${t.file}`
    if (seen.has(key)) {
      return false
    }
    seen.add(key)
    return true
  })
}

export interface CapabilityCounts {
  capability: string
  requirements: number
  scenarios: number
  /** Scenarios with at least one test. */
  tested: number
  /** Requirements with a recorded reason instead of a Playwright test. */
  noPlaywright: number
}

export function capabilityCounts(
  capability: string,
  requirements: Requirement[],
  tests: TestCase[],
): CapabilityCounts {
  return {
    capability,
    requirements: requirements.length,
    scenarios: requirements.reduce((n, r) => n + r.scenarios.length, 0),
    tested: requirements.reduce(
      (n, r) =>
        n +
        r.scenarios.filter((s) => tests.some((t) => covers(t, r.name, s)))
          .length,
      0,
    ),
    noPlaywright: requirements.filter((r) => r.noPlaywrightReason !== undefined)
      .length,
  }
}

function requirementSection(r: Requirement, tests: TestCase[]): string[] {
  const playwright = testFiles(
    tests.filter(
      (t) => t.runner === 'playwright' && underRequirement(t, r.name),
    ),
  )
  return [
    '',
    `## ${r.name}`,
    '',
    r.noPlaywrightReason !== undefined
      ? `**No Playwright test:** ${cell(r.noPlaywrightReason)}`
      : `**Playwright:** ${playwright.length > 0 ? playwright.map((t) => sourceLink(t.file)).join(', ') : '*none*'}`,
    '',
    table(
      ['Scenario', 'Tests'],
      r.scenarios.map((s) => {
        const covering = testFiles(tests.filter((t) => covers(t, r.name, s)))
        return [
          cell(s),
          covering.length > 0 ? covering.map(testLink).join('<br>') : '*none*',
        ]
      }),
    ),
  ]
}

/** A capability's page: its requirements with each scenario's tests. */
export function capabilityPage(
  capability: string,
  requirements: Requirement[],
  tests: TestCase[],
): string {
  const counts = capabilityCounts(capability, requirements, tests)
  const body = [
    `${String(counts.requirements)} requirements and ${String(counts.scenarios)} scenarios in ${sourceLink(`openspec/specs/${capability}/spec.md`)}. A scenario's test is \`test('<scenario>')\` inside \`describe('<requirement>')\`, in Vitest or Playwright.`,
    ...requirements.flatMap((r) => requirementSection(r, tests)),
  ].join('\n')
  return page(
    {
      title: capability,
      description: `The ${capability} spec's requirements and scenarios with their tests.`,
      order: 1,
    },
    body,
  )
}

/** The overview: every capability with its counts. */
export function specsIndexPage(counts: CapabilityCounts[]): string {
  const sum = (key: keyof Omit<CapabilityCounts, 'capability'>) =>
    counts.reduce((n, c) => n + c[key], 0)
  const body = [
    'Every requirement is an OpenSpec requirement in `openspec/specs/<capability>/spec.md`. Every scenario needs a test and every requirement a Playwright test or a recorded reason; `pnpm check:traceability` enforces it in CI. These pages show which tests cover what.',
    '',
    table(
      [
        'Capability',
        'Requirements',
        'Scenarios',
        'Scenarios tested',
        'No Playwright test',
      ],
      [
        ...counts.map((c) => [
          `[${code(c.capability)}](/specs/${slug(c.capability)}/)`,
          String(c.requirements),
          String(c.scenarios),
          String(c.tested),
          String(c.noPlaywright),
        ]),
        [
          '**Total**',
          String(sum('requirements')),
          String(sum('scenarios')),
          String(sum('tested')),
          String(sum('noPlaywright')),
        ],
      ],
    ),
  ].join('\n')
  return page(
    {
      title: 'Specs and tests',
      description:
        'Every capability, requirement and scenario of the OpenSpec specs with the tests that cover them.',
      order: 0,
    },
    body,
  )
}
