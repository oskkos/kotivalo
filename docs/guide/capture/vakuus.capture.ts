// Vakuus: the deposit return reminder and the return form. Nothing is saved.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { satamakatu } from './demo'
import { demoFlatId, ui } from './ui'
import { ANNIKA } from './paths'
import { shot } from './shot'

test.use({ storageState: ANNIKA })

test('The deposit return', async ({ page }) => {
  const id = await demoFlatId(page, satamakatu.streetAddress)
  await page.goto(`/properties/${id}/tenancy`)
  await waitForHydration(page)
  await expect(
    page.getByText(ui('deposit_pending_title')).first(),
  ).toBeVisible()
  await shot(page, 'deposit-reminder', { fullPage: true })

  await page.getByRole('link', { name: ui('deposit_pending_action') }).click()
  await waitForHydration(page)
  await shot(page, 'deposit-return-full', { fullPage: true })

  await page
    .getByRole('button', { name: ui('deposit_return_deductions') })
    .click()
  await page
    .getByRole('textbox', { name: ui('deposit_return_damage_kept') })
    .fill('120')
  await shot(page, 'deposit-return-deductions', { fullPage: true })
})
