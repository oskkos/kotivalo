// Lomake 7H: a flat's form 7H page, copying a value and the PDF.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu, LAST_YEAR } from './demo'
import { demoFlatId } from './fi'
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
    .getByRole('button', { name: /Bruttovuokratulot/ })
    .click()
  // The open row at the top of the screen, its breakdown under it.
  await page.locator('[data-row="2.1"]').evaluate((row) => {
    row.scrollIntoView({ block: 'start' })
  })
  await shot(page, 'form-7h-breakdown')
  await page
    .locator('[data-row="2.1"]')
    .getByRole('button', { name: /Bruttovuokratulot/ })
    .click()

  await page.getByRole('button', { name: /^Kopioi rivi 2\.1/ }).click()
  await expect(page.getByText(/^Kopioitu:/)).toBeVisible()
  await shot(page, 'form-7h-copied')

  await page.goto(`/year-summary?year=${String(LAST_YEAR)}`)
  await waitForHydration(page)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Lataa PDF' }).click()
  await download
  await shot(page, 'pdf-downloaded')
})
