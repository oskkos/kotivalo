// Vastikkeet: the charge amounts page, setting an amount, a financing
// charge, the treatment, and the charges by month. The demo data is not
// changed: a one-off month is set on a flat of the script's own.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu, LAST_YEAR } from './demo'
import { shot } from './shot'
import { action, addFlat, demoFlatId, typedDate, ui } from './ui'

test('The charge amounts and their forms', async ({ page }) => {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  const amounts = `/properties/${id}/amounts`
  await page.goto(amounts)
  await waitForHydration(page)
  await shot(page, 'amounts-page', { fullPage: true })

  await page
    .getByRole('button', {
      name: action('amounts_change', 'amounts_maintenance_charge'),
      exact: true,
    })
    .click()
  await waitForHydration(page)
  await shot(page, 'amount-form', { fullPage: true })

  await page.goto(amounts)
  await waitForHydration(page)
  await page.getByRole('button', { name: ui('amounts_financing_add') }).click()
  await waitForHydration(page)
  await shot(page, 'financing-form', { fullPage: true })

  await page.goto(amounts)
  await waitForHydration(page)
  await page
    .getByRole('button', {
      name: action('amounts_change', 'amounts_treatment_label'),
    })
    .first()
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

test('A one-off month of a charge', async ({ page }) => {
  // A flat of its own, so the demo flats stay as other pages show them.
  const id = await addFlat(page, {
    streetAddress: 'Poikkeustie 2 A 1',
    postcode: '33100',
    city: 'Tampere',
    rooms: 2,
    floorArea: '44',
    ownedSince: typedDate(LAST_YEAR, 1, 1),
  })
  await page.goto(`/properties/${id}/amounts`)
  await waitForHydration(page)
  await page
    .getByRole('button', {
      name: action('amounts_set', 'amounts_maintenance_charge'),
      exact: true,
    })
    .click()
  await waitForHydration(page)
  await page
    .getByRole('textbox', { name: ui('amounts_form_amount') })
    .fill('214')
  await page
    .getByRole('textbox', { name: ui('amounts_form_from') })
    .fill(typedDate(LAST_YEAR, 1, 1))
  await page
    .getByRole('button', { name: ui('amounts_form_save_first') })
    .click()
  await expect(
    page.getByRole('heading', { name: ui('amounts_title'), exact: true }),
  ).toBeVisible()

  await page.getByRole('button', { name: ui('month_exception_add') }).click()
  await waitForHydration(page)
  await page
    .getByRole('combobox', { name: ui('month_field_month') })
    .selectOption('03')
  await page
    .getByRole('combobox', { name: ui('month_field_year') })
    .selectOption(String(LAST_YEAR))
  await page
    .getByRole('textbox', { name: ui('month_exception_amount_label') })
    .fill('0')
  await page
    .getByRole('textbox', { name: ui('month_exception_note_label') })
    .fill('Vastikevapaa kuukausi')
  await shot(page, 'one-off-charge-form', { fullPage: true })
  await page.getByRole('button', { name: ui('month_exception_save') }).click()
  await expect(
    page.getByRole('heading', { name: ui('amounts_title'), exact: true }),
  ).toBeVisible()
  await expect(
    page.getByText('Vastikevapaa kuukausi').filter({ visible: true }),
  ).toBeVisible()
  await shot(page, 'one-off-months-card', { fullPage: true })

  await page.goto(`/properties/${id}/charges?year=${String(LAST_YEAR)}`)
  await waitForHydration(page)
  await expect(
    page.getByText('Vastikevapaa kuukausi').filter({ visible: true }),
  ).toBeVisible()
  await shot(page, 'charges-one-off', { fullPage: true })

  // The flat goes, so it doesn't show on the other pages.
  await page.goto(`/properties/${id}`)
  await waitForHydration(page)
  await page.getByRole('button', { name: ui('flat_details_menu') }).click()
  await page.getByRole('menuitem', { name: ui('property_delete') }).click()
  const dialog = page.getByRole('dialog')
  await dialog
    .getByRole('textbox', { name: ui('property_delete_address') })
    .fill('Poikkeustie 2 A 1')
  await dialog
    .getByRole('button', { name: ui('property_delete_permanently') })
    .click()
  await expect(page).toHaveURL(/\/$/)
})
