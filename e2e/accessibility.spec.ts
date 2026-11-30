import { expect, test } from '@playwright/test'
import { analyzeAccessibility, checkAccessibility } from './support/axe'

// Pages made in the test: no app and no sign-in, so these test the helper's
// sorting and nothing else.
const page = (body: string) =>
  `<!doctype html><html lang="en"><head><title>Test</title></head><body><main>${body}</main></body></html>`

test.describe('Which axe findings fail the check', () => {
  test('An unnamed button fails the check', async ({ page: browserPage }) => {
    await browserPage.setContent(page('<h1>Test</h1><button></button>'))
    const { blocking } = await analyzeAccessibility(browserPage)
    expect(blocking.map((finding) => finding.id)).toContain('button-name')
  })

  test('A skipped heading level is only reported', async ({
    page: browserPage,
  }, testInfo) => {
    await browserPage.setContent(page('<h1>Test</h1><h3>Skipped</h3>'))
    await checkAccessibility(browserPage, testInfo, 'skipped heading')
    const attachment = testInfo.attachments.find((item) =>
      item.name.startsWith('axe '),
    )
    expect(attachment?.body?.toString()).toContain('heading-order')
  })
})
