// Vuokralainen: the Tenancy page, the new tenant form, changing the rent and
// the occupants, and adding a fee. Nothing is saved, except on a flat of the
// script's own for the one-off month.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu, LAST_YEAR, satamakatu, THIS_YEAR } from './demo'
import { addFlatFi, demoFlatId } from './fi'
import { ANNIKA } from './paths'
import { shot } from './shot'

test.use({ storageState: ANNIKA })

test('The Tenancy page and its forms', async ({ page }) => {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  await page.goto(`/properties/${id}/tenancy`)
  await waitForHydration(page)
  await shot(page, 'tenancy-page', { fullPage: true })

  await page
    .getByRole('region', { name: 'Vuokra', exact: true })
    .getByRole('link', { name: 'Muuta' })
    .click()
  await waitForHydration(page)
  await shot(page, 'rent-change-form', { fullPage: true })

  await page.goto(`/properties/${id}/tenancy`)
  await waitForHydration(page)
  await page.getByRole('button', { name: 'Muuta asukasmäärää' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await shot(page, 'occupants-dialog')

  await page.goto(`/properties/${id}/tenancy`)
  await waitForHydration(page)
  await page.getByRole('link', { name: 'Lisää maksu' }).click()
  await waitForHydration(page)
  await page.getByRole('button', { name: 'Sauna', exact: true }).click()
  await shot(page, 'fee-form', { fullPage: true })
})

test('The new tenant form', async ({ page }) => {
  const id = await demoFlatId(page, satamakatu.streetAddress)
  await page.goto(`/properties/${id}/tenancy/new`)
  await waitForHydration(page)
  await page.getByRole('textbox', { name: 'Nimi' }).fill('Laura Esimerkki')
  await page.getByRole('textbox', { name: 'Puhelin' }).fill('040 555 0101')
  await shot(page, 'tenant-form', { fullPage: true })
})

test('A one-off rent for a month', async ({ page }) => {
  // A flat of its own, so the demo flats stay as other pages show them.
  const id = await addFlatFi(page, {
    streetAddress: 'Poikkeustie 4 B 2',
    postcode: '33100',
    city: 'Tampere',
    rooms: 'Kaksio',
    floorArea: '44',
    ownedSince: `1.1.${String(LAST_YEAR)}`,
  })
  await page.goto(`/properties/${id}/tenancy/new`)
  await waitForHydration(page)
  await page.getByRole('textbox', { name: 'Nimi' }).fill('Aino Koski')
  await page
    .getByRole('textbox', { name: 'Alkaa' })
    .fill(`1.1.${String(LAST_YEAR)}`)
  await page.getByRole('textbox', { name: 'Vuokra €/kk' }).fill('890')
  await page.getByRole('textbox', { name: 'Eräpäivä' }).fill('5')
  await page.getByRole('button', { name: 'Tallenna vuokralainen' }).click()
  await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
  await waitForHydration(page)

  const rentCard = page.getByRole('region', { name: 'Vuokra', exact: true })
  await rentCard.getByRole('link', { name: 'Poikkeava kuukausi' }).click()
  await waitForHydration(page)
  // This month, with the month field's values.
  const month = String(new Date().getMonth() + 1).padStart(2, '0')
  await page.getByRole('combobox', { name: 'Kuukausi' }).selectOption(month)
  await page
    .getByRole('combobox', { name: 'Vuosi' })
    .selectOption(String(THIS_YEAR))
  await page.getByRole('textbox', { name: 'Vuokra tässä kuussa' }).fill('600')
  await page
    .getByRole('textbox', { name: 'Huomautus (ei pakollinen)' })
    .fill('Remontti')
  await shot(page, 'one-off-rent-form', { fullPage: true })
  await page.getByRole('button', { name: 'Tallenna poikkeus' }).click()
  await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
  await expect(rentCard.getByText('Remontti').first()).toBeVisible()
  await shot(page, 'rent-card-one-off', { fullPage: true })

  // The flat goes, so it doesn't show on the other pages.
  await page.goto(`/properties/${id}`)
  await waitForHydration(page)
  await page.getByRole('button', { name: 'Muut toiminnot' }).click()
  await page.getByRole('menuitem', { name: 'Poista asunto' }).click()
  const dialog = page.getByRole('dialog')
  await dialog
    .getByRole('textbox', { name: 'Vahvista kirjoittamalla katuosoite' })
    .fill('Poikkeustie 4 B 2')
  await dialog.getByRole('button', { name: 'Poista pysyvästi' }).click()
  await expect(page).toHaveURL(/\/$/)
})
