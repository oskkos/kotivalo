// Vuokralainen: the Tenancy page, the new tenant form, changing the rent and
// the occupants, and adding a fee. Nothing is saved, except on a flat of the
// script's own for the one-off month.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu, LAST_YEAR, satamakatu, THIS_YEAR } from './demo'
import { addFlat, demoFlatId, typedDate, ui } from './ui'
import { shot } from './shot'

test('The Tenancy page and its forms', async ({ page }) => {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  await page.goto(`/properties/${id}/tenancy`)
  await waitForHydration(page)
  await shot(page, 'tenancy-page', { fullPage: true })

  await page
    .getByRole('region', { name: ui('tenancy_rent'), exact: true })
    .getByRole('link', { name: ui('amounts_change') })
    .click()
  await waitForHydration(page)
  await shot(page, 'rent-change-form', { fullPage: true })

  await page.goto(`/properties/${id}/tenancy`)
  await waitForHydration(page)
  await page
    .getByRole('button', { name: ui('tenancy_occupants_change_label') })
    .click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await shot(page, 'occupants-dialog')

  await page.goto(`/properties/${id}/tenancy`)
  await waitForHydration(page)
  await page.getByRole('link', { name: ui('tenancy_fee_add') }).click()
  await waitForHydration(page)
  await page
    .getByRole('button', { name: ui('charge_kind_sauna'), exact: true })
    .click()
  await shot(page, 'fee-form', { fullPage: true })
})

test('The new tenant form', async ({ page }) => {
  const id = await demoFlatId(page, satamakatu.streetAddress)
  await page.goto(`/properties/${id}/tenancy/new`)
  await waitForHydration(page)
  await page
    .getByRole('textbox', { name: ui('tenancy_form_first_name') })
    .fill('Laura')
  await page
    .getByRole('textbox', { name: ui('tenancy_form_last_name') })
    .fill('Esimerkki')
  await page
    .getByRole('textbox', { name: ui('tenancy_form_phone') })
    .fill('040 555 0101')
  await shot(page, 'tenant-form', { fullPage: true })
})

test('A one-off rent for a month', async ({ page }) => {
  // A flat of its own, so the demo flats stay as other pages show them.
  const id = await addFlat(page, {
    streetAddress: 'Poikkeustie 4 B 2',
    postcode: '33100',
    city: 'Tampere',
    rooms: 2,
    floorArea: '44',
    ownedSince: typedDate(LAST_YEAR, 1, 1),
  })
  await page.goto(`/properties/${id}/tenancy/new`)
  await waitForHydration(page)
  await page
    .getByRole('textbox', { name: ui('tenancy_form_first_name') })
    .fill('Aino')
  await page
    .getByRole('textbox', { name: ui('tenancy_form_last_name') })
    .fill('Koski')
  await page
    .getByRole('textbox', { name: ui('tenancy_form_start') })
    .fill(typedDate(LAST_YEAR, 1, 1))
  await page.getByRole('textbox', { name: ui('tenancy_form_rent') }).fill('890')
  await page.getByRole('textbox', { name: ui('tenancy_due_day') }).fill('5')
  await page.getByRole('button', { name: ui('tenancy_form_save_new') }).click()
  await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
  await waitForHydration(page)

  const rentCard = page.getByRole('region', {
    name: ui('tenancy_rent'),
    exact: true,
  })
  await rentCard
    .getByRole('link', { name: ui('month_exception_title') })
    .click()
  await waitForHydration(page)
  // This month, with the month field's values.
  const month = String(new Date().getMonth() + 1).padStart(2, '0')
  await page
    .getByRole('combobox', { name: ui('month_field_month') })
    .selectOption(month)
  await page
    .getByRole('combobox', { name: ui('month_field_year') })
    .selectOption(String(THIS_YEAR))
  await page
    .getByRole('textbox', { name: ui('month_exception_rent_amount_label') })
    .fill('600')
  await page
    .getByRole('textbox', { name: ui('month_exception_note_label') })
    .fill('Remontti')
  await shot(page, 'one-off-rent-form', { fullPage: true })
  await page.getByRole('button', { name: ui('month_exception_save') }).click()
  await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
  await expect(rentCard.getByText('Remontti').first()).toBeVisible()
  await shot(page, 'rent-card-one-off', { fullPage: true })

  // The flat goes, so it doesn't show on the other pages.
  await page.goto(`/properties/${id}`)
  await waitForHydration(page)
  await page.getByRole('button', { name: ui('flat_details_menu') }).click()
  await page.getByRole('menuitem', { name: ui('property_delete') }).click()
  const dialog = page.getByRole('dialog')
  await dialog
    .getByRole('textbox', { name: ui('property_delete_address') })
    .fill('Poikkeustie 4 B 2')
  await dialog
    .getByRole('button', { name: ui('property_delete_permanently') })
    .click()
  await expect(page).toHaveURL(/\/$/)
})
