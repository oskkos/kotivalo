// Käyttömaksut: the usage charges page, its forms and the charges by month.
// Nothing is saved.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu, LAST_YEAR } from './demo'
import { demoFlatId, ui, uiStart } from './ui'
import { shot } from './shot'

test('The usage charges and their forms', async ({ page }) => {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  await page.goto(`/properties/${id}/usage-charges`)
  await waitForHydration(page)
  await shot(page, 'usage-charges-page', { fullPage: true })

  await page.goto(`/properties/${id}/usage-charges/new`)
  await waitForHydration(page)
  await page
    .getByRole('button', { name: ui('charge_kind_water'), exact: true })
    .click()
  await shot(page, 'usage-charge-form', { fullPage: true })

  await page.goto(`/properties/${id}/usage-charges`)
  await waitForHydration(page)
  await page
    .getByRole('link', { name: uiStart('usage_charge_form_title') })
    .first()
    .click()
  await waitForHydration(page)
  await shot(page, 'usage-charge-change', { fullPage: true })

  // The one-off month form, filled in but not saved.
  await page.goto(`/properties/${id}/usage-charges`)
  await waitForHydration(page)
  await page.getByRole('link', { name: ui('month_exception_add') }).click()
  await waitForHydration(page)
  await page
    .getByRole('button', { name: ui('charge_kind_water'), exact: true })
    .click()
  await page
    .getByRole('combobox', { name: ui('month_field_month') })
    .selectOption('06')
  await page
    .getByRole('combobox', { name: ui('month_field_year') })
    .selectOption(String(LAST_YEAR))
  await page
    .getByRole('textbox', { name: ui('month_exception_amount_label') })
    .fill('10')
  await page
    .getByRole('textbox', { name: ui('month_exception_note_label') })
    .fill('Hyvitys')
  await shot(page, 'usage-charge-one-off-form', { fullPage: true })
})

test('The usage charges by month', async ({ page }) => {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  await page.goto(`/properties/${id}/usage-charges/months`)
  await waitForHydration(page)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await shot(page, 'usage-charges-months', { fullPage: true })
})
