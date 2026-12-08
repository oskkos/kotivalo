// Tulot ja menot: the entries page, the new entry form, an entry's details.
// The form is filled in but not saved.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu } from './demo'
import { demoFlatId, ui } from './ui'
import { shot } from './shot'

test('The entries, the form and an entry', async ({ page }) => {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  await page.goto(`/properties/${id}/transactions`)
  await waitForHydration(page)
  await shot(page, 'entries-page', { fullPage: true })

  await page.goto('/transactions/new')
  await waitForHydration(page)
  await shot(page, 'entry-form-empty', { fullPage: true })

  await page
    .getByRole('button', {
      name: ui('transactions_category_annual_repair'),
      exact: true,
    })
    .click()
  await page
    .getByRole('textbox', { name: ui('transactions_amount') })
    .fill('85')
  await page
    .getByRole('textbox', { name: ui('transactions_note') })
    .fill('Lukon vaihto')
  await shot(page, 'entry-form-filled', { fullPage: true })

  await page
    .getByRole('button', {
      name: ui('transactions_category_improvement'),
      exact: true,
    })
    .click()
  const deduction = page.getByRole('group', {
    name: ui('transactions_deduction'),
  })
  await expect(deduction).toBeVisible()
  // The sticky save button would cover the hint in a full-page shot.
  await deduction.evaluate((el) => {
    el.scrollIntoView({ block: 'center' })
  })
  await shot(page, 'entry-form-improvement')

  await page.goto(`/properties/${id}/transactions`)
  await waitForHydration(page)
  await page.getByText('Vuokrailmoitus').first().click()
  await expect(page).toHaveURL(/\/transactions\/[^/]+$/)
  await waitForHydration(page)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await shot(page, 'entry-details', { fullPage: true })
})
