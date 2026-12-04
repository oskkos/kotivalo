// Vuokranmaksut: the rent summary, the rent payments page, a month's
// payments and the payment dialog. Nothing is saved.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu, LAST_YEAR } from './demo'
import { currentTenancyId, demoFlatId, paidLine, ui } from './ui'
import { ANNIKA } from './paths'
import { shot } from './shot'

test.use({ storageState: ANNIKA })

const thisMonth = () => {
  const now = new Date()
  return `${String(now.getFullYear())}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

test('Rent payments', async ({ page }) => {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  await shot(page, 'rent-summary')

  await page.goto(`/properties/${id}/rent`)
  await waitForHydration(page)
  await shot(page, 'rent-payments-year', { fullPage: true })

  const tenancy = await currentTenancyId(page, id)
  await page.goto(`/properties/${id}/rent/${tenancy}/${String(LAST_YEAR)}-06`)
  await waitForHydration(page)
  await shot(page, 'rent-month-paid', { fullPage: true })

  await page.goto(`/properties/${id}/rent/${tenancy}/${thisMonth()}`)
  await waitForHydration(page)
  // The demo data leaves this month unpaid; a payment here is left over
  // from an interrupted `pnpm screenshots:generate` (manifest.screens.ts).
  await expect(page.getByText(paidLine())).toHaveCount(0)
  await shot(page, 'rent-month-unpaid', { fullPage: true })
  await page.getByRole('button', { name: ui('rent_payment_add') }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await shot(page, 'rent-payment-dialog')
})
