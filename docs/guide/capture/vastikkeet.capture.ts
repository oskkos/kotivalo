// Vastikkeet: the charge amounts page, setting an amount, a financing
// charge, the treatment, and the charges by month. The demo data is not
// changed: a one-off month is set on a flat of the script's own.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu, LAST_YEAR } from './demo'
import { addFlatFi, demoFlatId } from './fi'
import { ANNIKA } from './paths'
import { shot } from './shot'

test.use({ storageState: ANNIKA })

test('The charge amounts and their forms', async ({ page }) => {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  const amounts = `/properties/${id}/amounts`
  await page.goto(amounts)
  await waitForHydration(page)
  await shot(page, 'amounts-page', { fullPage: true })

  await page.getByRole('button', { name: /^Muuta: Hoitovastike$/ }).click()
  await waitForHydration(page)
  await shot(page, 'amount-form', { fullPage: true })

  await page.goto(amounts)
  await waitForHydration(page)
  await page.getByRole('button', { name: 'Lisää rahoitusvastike' }).click()
  await waitForHydration(page)
  await shot(page, 'financing-form', { fullPage: true })

  await page.goto(amounts)
  await waitForHydration(page)
  await page
    .getByRole('button', { name: /^Muuta: Käsittely taloyhtiössä/ })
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
  const id = await addFlatFi(page, {
    streetAddress: 'Poikkeustie 2 A 1',
    postcode: '33100',
    city: 'Tampere',
    rooms: 'Kaksio',
    floorArea: '44',
    ownedSince: `1.1.${String(LAST_YEAR)}`,
  })
  await page.goto(`/properties/${id}/amounts`)
  await waitForHydration(page)
  await page.getByRole('button', { name: /^Aseta: Hoitovastike$/ }).click()
  await waitForHydration(page)
  await page.getByRole('textbox', { name: 'Summa (€/kk)' }).fill('214')
  await page
    .getByRole('textbox', { name: 'Voimassa alkaen' })
    .fill(`1.1.${String(LAST_YEAR)}`)
  await page.getByRole('button', { name: 'Tallenna summa' }).click()
  await expect(
    page.getByRole('heading', { name: 'Vastikkeet', exact: true }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Lisää poikkeava kuukausi' }).click()
  await waitForHydration(page)
  await page.getByRole('combobox', { name: 'Kuukausi' }).selectOption('03')
  await page
    .getByRole('combobox', { name: 'Vuosi' })
    .selectOption(String(LAST_YEAR))
  await page.getByRole('textbox', { name: 'Summa tässä kuussa' }).fill('0')
  await page
    .getByRole('textbox', { name: 'Huomautus (ei pakollinen)' })
    .fill('Vastikevapaa kuukausi')
  await shot(page, 'one-off-charge-form', { fullPage: true })
  await page.getByRole('button', { name: 'Tallenna poikkeus' }).click()
  await expect(
    page.getByRole('heading', { name: 'Vastikkeet', exact: true }),
  ).toBeVisible()
  await expect(page.getByText('Vastikevapaa kuukausi')).toBeVisible()
  await shot(page, 'one-off-months-card', { fullPage: true })

  await page.goto(`/properties/${id}/charges?year=${String(LAST_YEAR)}`)
  await waitForHydration(page)
  await expect(page.getByText('Vastikevapaa kuukausi')).toBeVisible()
  await shot(page, 'charges-one-off', { fullPage: true })

  // The flat goes, so it doesn't show on the other pages.
  await page.goto(`/properties/${id}`)
  await waitForHydration(page)
  await page.getByRole('button', { name: 'Muut toiminnot' }).click()
  await page.getByRole('menuitem', { name: 'Poista asunto' }).click()
  const dialog = page.getByRole('dialog')
  await dialog
    .getByRole('textbox', { name: 'Vahvista kirjoittamalla katuosoite' })
    .fill('Poikkeustie 2 A 1')
  await dialog.getByRole('button', { name: 'Poista pysyvästi' }).click()
  await expect(page).toHaveURL(/\/$/)
})
