// Tulot ja kulut kuukausittain: a demo flat's income and costs page, this
// year and last year. The demo data is not changed.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu, LAST_YEAR } from './demo'
import { shot } from './shot'
import { demoFlatId, ui } from './ui'

test('The income and costs page', async ({ page }) => {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  await page.goto(`/properties/${id}/ledger?year=${String(LAST_YEAR)}`)
  await waitForHydration(page)
  await expect(
    page.getByRole('heading', { name: ui('ledger_title'), level: 1 }),
  ).toBeVisible()
  await shot(page, 'ledger-year')
})
