// Automated accessibility checks with axe (spec: "Automated accessibility
// check of the pages", "Which axe findings fail the check"). axe's default
// rules: WCAG 2.x A and AA, and its best practices. It can't see non-text
// contrast, focus order or how a screen reader reads a page; the contrast
// unit tests and the manual check (README, "Accessibility") cover those.
import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, type TestInfo } from '@playwright/test'
import { waitForHydration } from './sign-in'

export interface Finding {
  id: string
  impact: string | null | undefined
  help: string
  targets: string[]
}

export interface Findings {
  /** Serious and critical: these fail the check. */
  blocking: Finding[]
  /** Moderate, minor or without an impact: attached to the report only. */
  reported: Finding[]
}

interface AxeViolation {
  id: string
  impact?: string | null
  help: string
  nodes: { target: unknown[] }[]
}

/** Sorts axe's violations into the ones that fail the check and the rest. */
export function byImpact(violations: AxeViolation[]): Findings {
  const findings: Findings = { blocking: [], reported: [] }
  for (const violation of violations) {
    const finding: Finding = {
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      targets: violation.nodes.map((node) => node.target.map(String).join(' ')),
    }
    if (violation.impact === 'serious' || violation.impact === 'critical') {
      findings.blocking.push(finding)
    } else {
      findings.reported.push(finding)
    }
  }
  return findings
}

/**
 * Runs `scan` with a viewport as tall as the page, then puts the size back.
 * A sticky bar (the entry form's save button) covers the end of a long page
 * in a phone-sized viewport, and axe takes the bar's colour for the
 * background of the text under it: a contrast no one sees.
 */
async function withFullHeight<T>(
  page: Page,
  scan: () => Promise<T>,
): Promise<T> {
  const size = page.viewportSize()
  if (!size) {
    return scan()
  }
  const height = await page.evaluate(
    () => document.documentElement.scrollHeight,
  )
  if (height <= size.height) {
    return scan()
  }
  await page.setViewportSize({ width: size.width, height })
  try {
    return await scan()
  } finally {
    await page.setViewportSize(size)
  }
}

/** Scans the page as it is now, with axe's default rules. */
export async function analyzeAccessibility(page: Page): Promise<Findings> {
  const { violations } = await new AxeBuilder({ page }).analyze()
  return byImpact(violations)
}

const describeFinding = (finding: Finding) =>
  `${finding.id} (${finding.impact ?? 'no impact'}): ${finding.help}: ${finding.targets.slice(0, 3).join(' | ')}`

/**
 * Scans the page once it has hydrated. Blocking findings fail the test softly,
 * so one run lists every failing page; the others are attached as `axe <label>`.
 * Open dialogs only after their heading is visible, so no transition is scanned.
 */
export async function checkAccessibility(
  page: Page,
  testInfo: TestInfo,
  label: string,
): Promise<void> {
  await waitForHydration(page)
  // A dialog that is still fading in has colours halfway between the page's
  // and its own (a cancelled one rejects, and is over too), and axe would report contrast that no one sees.
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.effect?.getComputedTiming().iterations !== Infinity,
        )
        .map((animation) => animation.finished),
    ),
  )
  const { blocking, reported } = await withFullHeight(page, () =>
    analyzeAccessibility(page),
  )
  if (reported.length > 0) {
    await testInfo.attach(`axe ${label}`, {
      body: JSON.stringify(reported, null, 2),
      contentType: 'application/json',
    })
  }
  expect
    .soft(blocking.map(describeFinding), `axe on ${label} (${page.url()})`)
    .toEqual([])
}
