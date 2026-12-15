// A Playwright reporter for CI: lists the tests that passed only on a retry
// in the job summary, and as a warning on the run. `retries` in
// playwright.config.ts would otherwise hide them behind a green check.
import { appendFileSync } from 'node:fs'
import type { Reporter, Suite, TestCase } from '@playwright/test/reporter'

type Result = Pick<TestCase, 'outcome' | 'titlePath' | 'location' | 'results'>

/** The Markdown for the job summary; empty when no test was flaky. */
export function flakySummary(tests: Result[]): string {
  const flaky = tests.filter((test) => test.outcome() === 'flaky')
  if (flaky.length === 0) {
    return ''
  }
  return [
    '## Flaky tests',
    '',
    'Passed only on a retry:',
    '',
    ...flaky.map((test) => {
      // [root, project, file, …describes, test]
      const [, project = '', file = '', ...titles] = test.titlePath()
      const runs = String(test.results.length)
      return `- \`${file}:${String(test.location.line)}\` ${titles.join(' › ')} (${project}, run ${runs})`
    }),
    '',
  ].join('\n')
}

export default class FlakyReporter implements Reporter {
  private suite: Suite | undefined

  onBegin(_config: unknown, suite: Suite): void {
    this.suite = suite
  }

  onEnd(): void {
    const summary = flakySummary(this.suite?.allTests() ?? [])
    if (!summary) {
      return
    }
    const count = summary.split('\n').filter((l) => l.startsWith('- ')).length
    console.log(
      `::warning title=Flaky tests::${String(count)} passed only on a retry; see the job summary`,
    )
    if (process.env.GITHUB_STEP_SUMMARY) {
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary)
    }
  }

  printsToStdio(): boolean {
    return false
  }
}
