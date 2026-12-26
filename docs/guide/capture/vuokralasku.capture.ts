// Vuokralasku: the payee's account dialog, the rent invoice card and the
// download dialog. The account is set on the demo flat Koivukatu's tenancy
// (a rerun finds it set and edits it); nothing is downloaded.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu } from './demo'
import { demoFlatId, ui } from './ui'
import { shot } from './shot'

test('The rent account and the rent invoice', async ({ page }) => {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  await page.goto(`/properties/${id}/tenancy`)
  await waitForHydration(page)
  const card = page.getByRole('region', {
    name: ui('rent_invoice_card_title'),
    exact: true,
  })

  const add = card.getByRole('button', { name: ui('rent_invoice_card_add') })
  if ((await add.count()) > 0) {
    await add.click()
  } else {
    await card
      .getByRole('button', { name: ui('rent_invoice_card_edit') })
      .click()
  }
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await dialog
    .getByRole('textbox', { name: ui('rent_account_iban') })
    .fill('FI21 1234 5600 0007 85')
  await dialog
    .getByRole('textbox', { name: ui('rent_account_holder') })
    .fill('Annika Kotivalo')
  await shot(page, 'rent-account-dialog')
  await dialog.getByRole('button', { name: ui('rent_account_save') }).click()
  await expect(dialog).toBeHidden()

  await expect(card.getByText('FI21 1234 5600 0007 85')).toBeVisible()
  await card.scrollIntoViewIfNeeded()
  await shot(page, 'rent-invoice-card')

  await card
    .getByRole('button', { name: ui('rent_invoice_card_download') })
    .click()
  await expect(
    page.getByRole('button', { name: ui('rent_download_submit') }),
  ).toBeVisible()
  await shot(page, 'rent-download-dialog')
})
