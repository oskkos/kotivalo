// Vuokranmaksut: the rent summary, the rent payments page, a month's
// payments, the payment dialog and the confirmation of marking a year as
// paid. Nothing is saved.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu, LAST_YEAR, satamakatu } from './demo'
import { currentTenancyId, demoFlatId, paidLine, ui } from './ui'
import { shot } from './shot'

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
  await expect(
    page.getByText(paidLine()).filter({ visible: true }),
  ).toHaveCount(0)
  await shot(page, 'rent-month-unpaid', { fullPage: true })
  await page.getByRole('button', { name: ui('rent_payment_add') }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await shot(page, 'rent-payment-dialog')

  // The second flat's tenancy ended last year with no payments recorded, so
  // last year's months are all late. The confirmation is not saved.
  const other = await demoFlatId(page, satamakatu.streetAddress)
  await page.goto(`/properties/${other}/rent?year=${String(LAST_YEAR)}`)
  await waitForHydration(page)
  await page
    .getByRole('button', {
      name: ui('rent_payments_mark_year', { year: String(LAST_YEAR) }),
    })
    .click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await shot(page, 'mark-year-paid')
})
