// Asunnot: the flats list, adding and editing a flat, the housing company,
// the details page, archiving and deleting.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu } from './demo'
import { addFlat, demoFlatId, fillInFlat, ui, uiStart } from './ui'
import { shot } from './shot'

test('The flats list and adding a flat', async ({ page }) => {
  await page.goto('/')
  await waitForHydration(page)
  await shot(page, 'flat-list')

  await page
    .getByRole('link', { name: ui('property_add') })
    .first()
    .click()
  await waitForHydration(page)
  await shot(page, 'flat-form-empty')

  await fillInFlat(page, {
    streetAddress: 'Mäntykatu 5 B 3',
    postcode: '33200',
    city: 'Tampere',
    rooms: 3,
    floorArea: '62,5',
  })
  await page
    .getByRole('textbox', { name: ui('property_housing_company_name') })
    .fill('As Oy Mäntykatu 5')
  await page
    .getByRole('textbox', { name: ui('property_apartment_number') })
    .fill('B 3')
  await shot(page, 'flat-form-filled', { fullPage: true })
})

test('What needs attention', async ({ page }) => {
  // A flat of its own without charges or housing company details, so that
  // there is something to list whatever the demo data is.
  const id = await addFlat(page, {
    streetAddress: 'Tammitie 9 A 2',
    postcode: '33100',
    city: 'Tampere',
    rooms: 2,
    floorArea: '40',
  })
  await page.goto('/')
  await waitForHydration(page)
  // The row's own button: the only one on the list that opens a dialog.
  await page.locator('button[aria-haspopup="dialog"]').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await shot(page, 'attention-list')

  await page.goto(`/properties/${id}`)
  await waitForHydration(page)
  await page.getByRole('button', { name: ui('flat_details_menu') }).click()
  await page.getByRole('menuitem', { name: ui('property_delete') }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: ui('property_delete_confirm'), exact: true })
    .click()
  await expect(page).toHaveURL(/\/$/)
})

test('The details page and editing a flat', async ({ page }) => {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  await page.goto(`/properties/${id}`)
  await waitForHydration(page)
  await shot(page, 'flat-details', { fullPage: true })

  await page.goto(`/properties/${id}/edit`)
  await waitForHydration(page)
  await shot(page, 'flat-edit', { fullPage: true })
})

test('Archiving, restoring and deleting a flat', async ({ page }) => {
  // A flat of its own, so the demo flats stay as other pages show them.
  const id = await addFlat(page, {
    streetAddress: 'Pihlajatie 2 A 1',
    postcode: '33500',
    city: 'Tampere',
    rooms: 1,
    floorArea: '28',
  })
  await page.goto(`/properties/${id}`)
  await waitForHydration(page)
  await page.getByRole('button', { name: ui('flat_details_menu') }).click()
  await shot(page, 'flat-menu')

  await page.getByRole('menuitem', { name: ui('property_archive') }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await shot(page, 'archive-dialog')
  await page
    .getByRole('button', { name: ui('property_archive_confirm'), exact: true })
    .click()
  await expect(
    page.getByText(ui('data_export_col_archived'), { exact: false }).first(),
  ).toBeVisible()
  await shot(page, 'archived-band')

  await page.goto('/')
  await waitForHydration(page)
  await page
    .getByRole('button', { name: uiStart('properties_archived', { count: 1 }) })
    .click()
  await shot(page, 'archived-section', { fullPage: true })

  await page.goto(`/properties/${id}`)
  await waitForHydration(page)
  await page.getByRole('button', { name: ui('flat_details_menu') }).click()
  await page.getByRole('menuitem', { name: ui('property_delete') }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await shot(page, 'delete-dialog')
  await page
    .getByRole('dialog')
    .getByRole('button', { name: ui('property_delete_confirm'), exact: true })
    .click()
  await expect(page).toHaveURL(/\/$/)
  await shot(page, 'flat-deleted')
})

test('The building info', async ({ page }) => {
  // A flat of its own, so the demo flats stay as other pages show them.
  const id = await addFlat(page, {
    streetAddress: 'Haapakuja 4 C 7',
    postcode: '33100',
    city: 'Tampere',
    rooms: 2,
    floorArea: '45',
  })
  await page.goto(`/properties/${id}/building/contacts/new`)
  await waitForHydration(page)
  await page
    .getByRole('button', { name: ui('building_kind_maintenance'), exact: true })
    .click()
  await page
    .getByRole('textbox', { name: ui('building_field_name') })
    .fill('Esimerkkihuolto Oy')
  await page
    .getByRole('textbox', { name: ui('building_field_phone') })
    .fill('03 123 4567')
  await page
    .getByRole('textbox', { name: ui('building_field_on_call') })
    .fill('0400 123 456')
  await page.getByRole('button', { name: ui('building_save_contact') }).click()
  await expect(page).toHaveURL(new RegExp(`/properties/${id}$`))

  await page.goto(`/properties/${id}/building/notes`)
  await waitForHydration(page)
  await page
    .getByRole('textbox', { name: ui('building_note_sauna') })
    .fill('Vuoro lauantaisin klo 18')
  await page
    .getByRole('textbox', { name: ui('building_note_parking') })
    .fill('Paikka 14')
  await page.getByRole('button', { name: ui('building_save_notes') }).click()
  await expect(page).toHaveURL(new RegExp(`/properties/${id}$`))
  await waitForHydration(page)
  await page
    .getByRole('region', { name: ui('building_page_title') })
    .scrollIntoViewIfNeeded()
  await shot(page, 'building-info')
})
