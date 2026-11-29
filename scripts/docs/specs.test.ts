import { describe, expect, test } from 'vitest'
import type { TestCase } from '../traceability/check.ts'
import type { Requirement } from '../traceability/spec.ts'
import { capabilityCounts, capabilityPage, specsIndexPage } from './specs.ts'

const requirements: Requirement[] = [
  {
    capability: 'support',
    name: 'Help on the account page',
    scenarios: ['The address is shown', 'The guide is linked'],
    block: '',
  },
  {
    capability: 'support',
    name: 'Support address in emails',
    scenarios: ['The footer has the address'],
    block: '',
    noPlaywrightReason: 'emails are not opened in a browser',
  },
]

const tests: TestCase[] = [
  {
    runner: 'playwright',
    titlePath: ['Help on the account page', 'The address is shown'],
    file: 'e2e/support.spec.ts',
  },
  {
    runner: 'vitest',
    titlePath: ['Help on the account page', 'The address is shown'],
    file: 'src/features/account/AccountPage.test.tsx',
  },
  {
    runner: 'vitest',
    titlePath: ['Help on the account page', 'The address is shown'],
    file: 'src/features/account/AccountPage.test.tsx',
  },
  {
    runner: 'vitest',
    titlePath: [
      'Support address in emails',
      'Finnish',
      'The footer has the address',
    ],
    file: 'src/server/email/layout.test.ts',
  },
]

describe('Specs and tests pages', () => {
  test('counts the requirements, scenarios and tested scenarios', () => {
    expect(capabilityCounts('support', requirements, tests)).toEqual({
      capability: 'support',
      requirements: 2,
      scenarios: 3,
      tested: 2,
      noPlaywright: 1,
    })
  })

  test("a capability's page lists each scenario's test files once", () => {
    const page = capabilityPage('support', requirements, tests)
    expect(page).toContain('## Help on the account page')
    expect(page).toContain(
      '**Playwright:** [`e2e/support.spec.ts`](https://github.com/oskkos/kotivalo/blob/develop/e2e/support.spec.ts)',
    )
    expect(page).toContain(
      '| The address is shown | Playwright [`e2e/support.spec.ts`](https://github.com/oskkos/kotivalo/blob/develop/e2e/support.spec.ts)<br>Vitest [`src/features/account/AccountPage.test.tsx`](https://github.com/oskkos/kotivalo/blob/develop/src/features/account/AccountPage.test.tsx) |',
    )
    expect(page).toContain('| The guide is linked | *none* |')
  })

  test('shows the recorded reason for a requirement without Playwright', () => {
    const page = capabilityPage('support', requirements, tests)
    expect(page).toContain(
      '**No Playwright test:** emails are not opened in a browser',
    )
    expect(page).toContain(
      '| The footer has the address | Vitest [`src/server/email/layout.test.ts`]',
    )
  })

  test('the overview totals the capabilities', () => {
    const page = specsIndexPage([
      capabilityCounts('support', requirements, tests),
      capabilityCounts('account', [], tests),
    ])
    expect(page).toContain('| [`support`](/specs/support/) | 2 | 3 | 2 | 1 |')
    expect(page).toContain('| **Total** | 2 | 3 | 2 | 1 |')
  })
})
