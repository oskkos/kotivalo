// Vuosiyhteenveto: the year summary of last year, whose figures, and the
// whole flats.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { LAST_YEAR } from './demo'
import { ANNIKA } from './paths'
import { shot } from './shot'
import { uiStart } from './ui'

test.use({ storageState: ANNIKA })

test('The year summary', async ({ page }) => {
  await page.goto(`/year-summary?year=${String(LAST_YEAR)}`)
  await waitForHydration(page)
  await expect(
    page.getByRole('heading', { level: 1, name: String(LAST_YEAR) }),
  ).toBeVisible()
  await shot(page, 'year-summary', { fullPage: true })

  await page
    .getByRole('button', { name: uiStart('year_summary_holder_label') })
    .click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await shot(page, 'holder-sheet')

  await page.goto(`/year-summary?year=${String(LAST_YEAR)}&person=whole`)
  await waitForHydration(page)
  await shot(page, 'year-summary-whole', { fullPage: true })
})
