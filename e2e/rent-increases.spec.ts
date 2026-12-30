import { expect, test } from '@playwright/test'
import { checkAccessibility } from './support/axe'
import {
  cardValue,
  chooseReferenceMonth,
  failIndexFigures,
  openIncreaseTerms,
  rentIncreaseCard,
  saveIncreaseTerms,
  setIncreaseTerms,
  type IncreaseTerms,
} from './support/rent-increases'
import { accepted, grantRecording, ownerWithFlat } from './support/sharing'
import { addTenant, aino as tenant } from './support/tenancies'

// The tests' language is English, so the app is in English. The index figures
// are the committed ones (`INDEX_SOURCE` is `fixed`).

const aino = {
  ...tenant,
  contractMade: '15/12/2023',
  start: '01/01/2024',
  rent: '900',
}

// A first year far enough ahead that the tests don't age.
const firstYear = String(new Date().getFullYear() + 2)

const indexTerms: IncreaseTerms = {
  method: 'Index',
  firstYear,
  month: 'December',
  year: '2023',
}

test.describe('The rent increase card on the tenancy page', () => {
  test('The card with index terms', async ({ page }, testInfo) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await setIncreaseTerms(page, indexTerms)

    await expect(cardValue(page, 'Review')).toHaveText(/^yearly on 0?1\/0?1$/)
    await expect(cardValue(page, 'First review year')).toHaveText(firstYear)
    await expect(cardValue(page, 'Increase method')).toHaveText(
      'Cost-of-living index (1951:10=100)',
    )
    await expect(cardValue(page, 'Reference month')).toHaveText('December 2023')
    await expect(cardValue(page, 'Point figure')).toHaveText('2316')
    await expect(cardValue(page, 'Reference rent')).toHaveText('€900.00')
    await expect(cardValue(page, 'Next review')).toHaveText(
      `01/01/${firstYear}`,
    )
    await expect(
      rentIncreaseCard(page).getByRole('link', {
        name: 'Edit the rent increase terms',
      }),
    ).toHaveText('Edit')
    await checkAccessibility(page, testInfo, 'rent increase card')
  })

  test('The card without terms', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)

    await expect(
      rentIncreaseCard(page).getByText(
        'No rent increase terms have been added.',
      ),
    ).toBeVisible()
    await expect(
      rentIncreaseCard(page).getByRole('link', {
        name: 'Add rent increase terms',
      }),
    ).toBeVisible()
  })

  test('A member with recording rights edits the terms', async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await accepted(page, browser)
    await grantRecording(page, id)
    await addTenant(page, id, aino)
    await setIncreaseTerms(page, indexTerms)
    await jussi.goto(`/properties/${id}/tenancy`)

    await expect(cardValue(jussi, 'Point figure')).toHaveText('2316')
    await setIncreaseTerms(jussi, { method: 'Percentage', percentage: '3' })
    await expect(cardValue(jussi, 'Increase method')).toHaveText('3% a year')
  })

  test('A member without recording rights only sees', async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await accepted(page, browser)
    await addTenant(page, id, aino)
    await setIncreaseTerms(page, indexTerms)
    await jussi.goto(`/properties/${id}/tenancy`)

    await expect(cardValue(jussi, 'Point figure')).toHaveText('2316')
    await expect(rentIncreaseCard(jussi).getByRole('link')).toHaveCount(0)
  })
})

test.describe('Setting rent increase terms', () => {
  test('Adding index terms', async ({ page }, testInfo) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await openIncreaseTerms(page)
    await page.getByRole('button', { name: 'Index', exact: true }).click()
    await chooseReferenceMonth(page, 'December', '2023')

    await expect(
      page.getByRole('combobox', { name: 'Review month' }),
    ).toHaveValue('1')
    await expect(
      page.getByRole('textbox', { name: 'First review year' }),
    ).toHaveValue('2025')
    await expect(
      page.getByRole('textbox', { name: 'Point figure' }),
    ).toHaveValue('2316')
    await expect(page.getByText('Source: Statistics Finland')).toBeVisible()
    await expect(
      page.getByRole('textbox', { name: 'Reference rent' }),
    ).toHaveValue('900.00')
    await checkAccessibility(page, testInfo, 'rent increase terms form')

    await saveIncreaseTerms(page)
    await expect(cardValue(page, 'Reference month')).toHaveText('December 2023')
    await expect(cardValue(page, 'Reference rent')).toHaveText('€900.00')
  })

  test('A lease figure that differs from the statistics', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await openIncreaseTerms(page)
    await chooseReferenceMonth(page, 'December', '2023')
    await page.getByRole('textbox', { name: 'Point figure' }).fill('2326')

    await expect(
      page.getByText("Statistics Finland's point figure is 2316."),
    ).toBeVisible()
    await saveIncreaseTerms(page)
    await expect(cardValue(page, 'Point figure')).toHaveText('2326')
  })

  test("The figures can't be read", async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await failIndexFigures(page)
    await openIncreaseTerms(page)
    await chooseReferenceMonth(page, 'December', '2023')

    await expect(
      page.getByText(/^The index's point figures couldn't be read\./),
    ).toBeVisible()
    const figure = page.getByRole('textbox', { name: 'Point figure' })
    await expect(figure).toHaveValue('')
    await figure.fill('2316')
    await saveIncreaseTerms(page)
    await expect(cardValue(page, 'Point figure')).toHaveText('2316')
  })

  test('Removing the terms', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await setIncreaseTerms(page, indexTerms)
    await openIncreaseTerms(page)
    await page
      .getByRole('button', { name: 'Remove the rent increase terms' })
      .click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Remove', exact: true })
      .click()

    await expect(
      rentIncreaseCard(page).getByText(
        'No rent increase terms have been added.',
      ),
    ).toBeVisible()
  })
})
