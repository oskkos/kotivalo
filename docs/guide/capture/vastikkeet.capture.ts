// Vastikkeet: the charge amounts page, setting an amount, a financing
// charge, the treatment, and the charges by month. Nothing is saved.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu } from './demo'
import { demoFlatId } from './fi'
import { ANNIKA } from './paths'
import { shot } from './shot'

test.use({ storageState: ANNIKA })

test('The charge amounts and their forms', async ({ page }) => {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  const amounts = `/properties/${id}/amounts`
  await page.goto(amounts)
  await waitForHydration(page)
  await shot(page, 'amounts-page', { fullPage: true })

  await page.getByRole('button', { name: /^Muuta: Hoitovastike$/ }).click()
  await waitForHydration(page)
  await shot(page, 'amount-form', { fullPage: true })

  await page.goto(amounts)
  await waitForHydration(page)
  await page.getByRole('button', { name: 'Lisää rahoitusvastike' }).click()
  await waitForHydration(page)
  await shot(page, 'financing-form', { fullPage: true })

  await page.goto(amounts)
  await waitForHydration(page)
  await page
    .getByRole('button', { name: /^Muuta: Käsittely taloyhtiössä/ })
    .click()
  await waitForHydration(page)
  await shot(page, 'treatment-form', { fullPage: true })
})

test('The charges by month', async ({ page }) => {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  await page.goto(`/properties/${id}/charges`)
  await waitForHydration(page)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await shot(page, 'charges-year', { fullPage: true })
})
