// Lomake 7H: a flat's form 7H page, copying a value and the PDF.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu, LAST_YEAR } from './demo'
import { demoFlatId, ui, uiPattern, uiStart } from './ui'
import { ANNIKA } from './paths'
import { shot } from './shot'

test.use({ storageState: ANNIKA, permissions: ['clipboard-write'] })

test('The form 7H page and the PDF', async ({ page }) => {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  await page.goto(`/year-summary/${id}?year=${String(LAST_YEAR)}`)
  await waitForHydration(page)
  await shot(page, 'form-7h', { fullPage: true })

  await page
    .locator('[data-row="2.1"]')
    .getByRole('button', { name: uiPattern('transactions_row_gross_rent') })
    .click()
  // The open row at the top of the screen, its breakdown under it.
  await page.locator('[data-row="2.1"]').evaluate((row) => {
    row.scrollIntoView({ block: 'start' })
  })
  await shot(page, 'form-7h-breakdown')
  await page
    .locator('[data-row="2.1"]')
    .getByRole('button', { name: uiPattern('transactions_row_gross_rent') })
    .click()

  await page
    .getByRole('button', { name: uiStart('flat_tax_copy_row', { row: '2.1' }) })
    .click()
  await expect(
    page.getByText(uiStart('flat_tax_copied', { value: '' })),
  ).toBeVisible()
  await shot(page, 'form-7h-copied')

  await page.goto(`/year-summary?year=${String(LAST_YEAR)}`)
  await waitForHydration(page)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: ui('pdf_button') }).click()
  await download
  await shot(page, 'pdf-downloaded')
})
