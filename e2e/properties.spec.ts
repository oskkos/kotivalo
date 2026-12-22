import { expect, test, type Page } from '@playwright/test'
import { checkAccessibility } from './support/axe'
import { openAmounts, setAmount } from './support/amounts'
import {
  addFlat,
  card,
  fillInFlat,
  flatId,
  housingCompany,
  kuusikuja,
} from './support/flats'
import { signIn, uniqueEmail, waitForHydration } from './support/sign-in'
import { setPlus, setPlusOf } from './support/plus'

// The browser's language is English, so the app is in English.

test.describe('Adding a flat', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, uniqueEmail('asunto'))
    await page.goto('/properties/new')
  })

  test('Adding a flat opens its details page', async ({ page }) => {
    await fillInFlat(page, kuusikuja)
    await page.getByRole('button', { name: 'Save flat' }).click()

    await expect(page).toHaveURL(/\/properties\/(?!new$)[^/]+$/)
    await expect(
      page.getByRole('heading', { name: 'Kuusikuja 3 B 12' }),
    ).toBeVisible()
    await expect(page.getByText('The flat is vacant')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Add tenant' })).toBeVisible()

    await page.goto('/')
    await expect(card(page, 'Kuusikuja 3 B 12')).toContainText(
      'Tampere · 2 rooms 48.5 m²',
    )
  })

  test('Every new flat opens its details page', async ({ page }) => {
    await addFlat(page, kuusikuja)
    await setPlusOf(page)
    await page.goto('/properties/new')
    await fillInFlat(page, {
      ...kuusikuja,
      streetAddress: 'Koivupolku 7 A 4',
    })
    await page.getByRole('button', { name: 'Save flat' }).click()

    await expect(page).toHaveURL(/\/properties\/(?!new$)[^/]+$/)
    await expect(
      page.getByRole('heading', { name: 'Koivupolku 7 A 4' }),
    ).toBeVisible()
  })

  test('An invalid postcode is not saved', async ({ page }) => {
    await fillInFlat(page, { ...kuusikuja, postcode: '3310' })
    await page.getByRole('button', { name: 'Save flat' }).click()

    await expect(
      page.getByRole('textbox', { name: 'Postcode' }),
    ).toHaveAccessibleDescription('A postcode has 5 digits.')
    await expect(page).toHaveURL(/\/properties\/new$/)
  })

  test('An invalid floor area is not saved', async ({ page }) => {
    for (const floorArea of ['0', '48,55']) {
      await fillInFlat(page, { ...kuusikuja, floorArea })
      await page.getByRole('button', { name: 'Save flat' }).click()

      await expect(
        page.getByRole('textbox', { name: 'Floor area (m²)' }),
      ).toHaveAccessibleDescription(
        'Enter the floor area in square metres, for example 48.5.',
      )
      await expect(page).toHaveURL(/\/properties\/new$/)
    }
  })
})

test.describe('Flat pages', () => {
  test('a flat that does not exist is not found', async ({ page }) => {
    await signIn(page, uniqueEmail('asunto'))
    await page.goto('/properties/00000000-0000-0000-0000-000000000000/edit')

    await expect(
      page.getByRole('heading', { name: 'Flat not found' }),
    ).toBeVisible()
    await page.getByRole('link', { name: 'Back to flats' }).click()
    await expect(page).toHaveURL(/\/$/)
  })
})

test.describe('Editing a flat', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, uniqueEmail('muokkaus'))
    await addFlat(page, { ...kuusikuja, ...housingCompany })
    await card(page, 'Kuusikuja 3 B 12').getByRole('link').click()
    await page.getByRole('link', { name: 'Edit flat' }).click()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Edit flat' }),
    ).toBeVisible()
  })

  test("Editing a flat's floor area", async ({ page }) => {
    await page.getByRole('textbox', { name: 'Floor area (m²)' }).fill('49')
    await page.getByRole('button', { name: 'Save flat' }).click()

    await expect(page).toHaveURL(/\/properties\/(?!new$)[^/]+$/)
    await expect(page.getByText('2 rooms · 49 m²')).toBeVisible()
  })

  test('The edit form shows the current details', async ({ page }) => {
    const field = (name: string) => page.getByRole('textbox', { name })
    await expect(field('Street address')).toHaveValue('Kuusikuja 3 B 12')
    await expect(field('Postcode')).toHaveValue('33100')
    await expect(field('City')).toHaveValue('Tampere')
    // English formats the area with a decimal point.
    await expect(field('Floor area (m²)')).toHaveValue('48.5')
    await expect(field('Housing company name')).toHaveValue('As Oy Kuusikuja 3')
    await expect(field('Business ID')).toHaveValue('2345678-0')
    await expect(field('Apartment number')).toHaveValue('B 12')
    await expect(page.getByRole('button', { name: '2 rooms' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
})

test.describe('Listing flats', () => {
  test.beforeEach(async ({ page }) => {
    const email = uniqueEmail('lista')
    await signIn(page, email)
    await setPlus(page.request, email)
    await addFlat(page, { ...kuusikuja, streetAddress: 'Rantatie 15 C 21' })
    await addFlat(page, { ...kuusikuja, streetAddress: 'Koivupolku 7 A 4' })
  })

  test('Flats are listed by street address', async ({ page }) => {
    await expect(page.getByText('2 flats')).toBeVisible()
    await expect(page.getByRole('listitem')).toHaveText([
      /^Koivupolku 7 A 4/,
      /^Rantatie 15 C 21/,
    ])
  })
})

test.describe("A prompt to add a flat's charges", () => {
  const prompt = (page: Page) =>
    page.getByRole('region', { name: 'Charges', exact: true })

  test('A new flat prompts for its charges', async ({ page }, testInfo) => {
    await signIn(page, uniqueEmail('kehote'))
    await page.goto('/properties/new')
    await fillInFlat(page, kuusikuja)
    await page.getByRole('button', { name: 'Save flat' }).click()
    await expect(page).toHaveURL(/\/properties\/(?!new$)[^/]+$/)

    await expect(
      prompt(page).getByRole('link', { name: 'Add the charges' }),
    ).toBeVisible()
    await expect(page.getByText('Charges by month')).toHaveCount(0)
    await expect(page.getByText('Usage charges', { exact: true })).toBeVisible()
    await checkAccessibility(page, testInfo, 'charges prompt')
  })

  test('The prompt opens the charge amounts page', async ({ page }) => {
    await signIn(page, uniqueEmail('kehote2'))
    await addFlat(page, kuusikuja)
    await page.getByRole('link', { name: /Kuusikuja 3 B 12/ }).click()
    await prompt(page).getByRole('link', { name: 'Add the charges' }).click()

    await expect(page).toHaveURL(/\/properties\/[^/]+\/amounts$/)
  })

  test('A charge set ends the prompt', async ({ page }) => {
    await signIn(page, uniqueEmail('kehote3'))
    await addFlat(page, kuusikuja)
    const id = await flatId(page, kuusikuja.streetAddress)
    await openAmounts(page, id)
    // From next year, so the charge is not in effect today.
    const nextYear = String(new Date().getFullYear() + 1)
    await setAmount(page, 'Maintenance charge', '214', `01/01/${nextYear}`)
    await page.goto(`/properties/${id}`)

    await expect(prompt(page).getByText('Not set').first()).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Add the charges' }),
    ).toHaveCount(0)
  })

  test('Undoing the only charge brings the prompt back', async ({ page }) => {
    await signIn(page, uniqueEmail('kehote4'))
    await addFlat(page, kuusikuja)
    const id = await flatId(page, kuusikuja.streetAddress)
    await openAmounts(page, id)
    await setAmount(page, 'Maintenance charge', '214', '01/06/2025')
    await page
      .getByRole('button', { name: 'Change: Maintenance charge' })
      .click()
    await page.getByRole('button', { name: 'Undo the latest change' }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Undo change' })
      .click()
    await expect(
      page.getByRole('button', { name: 'Set: Maintenance charge' }),
    ).toBeVisible()
    await page.goto(`/properties/${id}`)

    await expect(
      prompt(page).getByRole('link', { name: 'Add the charges' }),
    ).toBeVisible()
  })
})

test.describe('The flat details page', () => {
  test('Selecting a flat opens its details page', async ({ page }) => {
    await signIn(page, uniqueEmail('tiedot'))
    await addFlat(page, kuusikuja)
    await card(page, 'Kuusikuja 3 B 12').getByRole('link').click()

    await expect(
      page.getByRole('heading', { level: 1, name: 'Flat details' }),
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Kuusikuja 3 B 12' }),
    ).toBeVisible()
    await expect(page.getByText('33100 Tampere')).toBeVisible()
    await expect(page.getByText('2 rooms · 48.5 m²')).toBeVisible()
  })
})

test.describe('First run without flats', () => {
  test('A new user sees how to add the first flat', async ({ page }) => {
    await signIn(page, uniqueEmail('ensimmainen'))

    await expect(
      page.getByRole('heading', { name: 'Add your first flat' }),
    ).toBeVisible()
    await page.getByRole('main').getByRole('link', { name: 'Add flat' }).click()
    await expect(
      page.getByRole('heading', { level: 1, name: 'New flat' }),
    ).toBeVisible()
  })
})

test.describe('Flats are shown only to users with access', () => {
  test("Another user's flat is not listed", async ({ page, browser }) => {
    await signIn(page, uniqueEmail('anna'))
    await addFlat(page, kuusikuja)

    const other = await browser.newPage()
    await signIn(other, uniqueEmail('bertta'))
    await expect(
      other.getByRole('heading', { name: 'Add your first flat' }),
    ).toBeVisible()
    await expect(other.getByText('Kuusikuja 3 B 12')).toHaveCount(0)
    await other.close()
  })

  test("Another user's flat cannot be opened", async ({ page, browser }) => {
    await signIn(page, uniqueEmail('anna'))
    await addFlat(page, kuusikuja)
    const id = await flatId(page, 'Kuusikuja 3 B 12')

    const other = await browser.newPage()
    await signIn(other, uniqueEmail('bertta'))
    await other.goto(`/properties/${id}/edit`)
    await expect(
      other.getByRole('heading', { name: 'Flat not found' }),
    ).toBeVisible()
    await expect(other.getByRole('textbox')).toHaveCount(0)
    await other.close()
  })
})

test.describe('The first ownership period', () => {
  test('Adding a flat records its owner from the given date', async ({
    page,
  }) => {
    await signIn(page, uniqueEmail('omistettu'))
    await page.goto('/properties/new')
    await waitForHydration(page)
    await fillInFlat(page, kuusikuja)
    const ownedSince = page.getByRole('textbox', { name: 'Owned since' })
    await ownedSince.fill('12/06/2022')
    await page.getByRole('button', { name: 'Save flat' }).click()

    await expect(page).toHaveURL(/\/properties\/(?!new$)[^/]+$/)
    await page.goto('/')
    await expect(card(page, kuusikuja.streetAddress)).toContainText('You 100%')
  })

  test('"Owned since" starts empty', async ({ page }) => {
    await signIn(page, uniqueEmail('tyhja'))
    await page.goto('/properties/new')
    await waitForHydration(page)
    await expect(
      page.getByRole('textbox', { name: 'Owned since' }),
    ).toHaveValue('')
  })

  test('A flat without "Owned since" is not saved', async ({ page }) => {
    await signIn(page, uniqueEmail('ilmanpaivaa'))
    await page.goto('/properties/new')
    await waitForHydration(page)
    await fillInFlat(page, kuusikuja)
    await page.getByRole('textbox', { name: 'Owned since' }).fill('')
    await page.getByRole('button', { name: 'Save flat' }).click()

    await expect(
      page.getByText('Enter the date as dd/mm/yyyy, for example 12/06/2022.'),
    ).toBeVisible()
    await expect(page).toHaveURL('/properties/new')
  })

  test('An ownership date in the future is refused', async ({ page }) => {
    await signIn(page, uniqueEmail('tulevaisuus'))
    await page.goto('/properties/new')
    await waitForHydration(page)
    await fillInFlat(page, kuusikuja)
    await page.getByRole('textbox', { name: 'Owned since' }).fill('31/12/2999')
    await page.getByRole('button', { name: 'Save flat' }).click()

    await expect(
      page.getByText("The date can't be in the future."),
    ).toBeVisible()
    await expect(page).toHaveURL('/properties/new')
  })
})

test.describe('The phone layout below 600 px', () => {
  test('A phone-sized window keeps the phone layout', async ({ page }) => {
    const email = uniqueEmail('puhelin')
    await signIn(page, email)
    await setPlus(page.request, email)
    for (const streetAddress of [
      'Hallilantie 12 B 8',
      'Koivupolku 7 A 4',
      'Kuusikuja 3 B 12',
    ]) {
      await addFlat(page, { ...kuusikuja, streetAddress })
    }
    await waitForHydration(page)

    const boxes = await Promise.all(
      ['Hallilantie 12 B 8', 'Koivupolku 7 A 4', 'Kuusikuja 3 B 12'].map(
        async (address) => card(page, address).boundingBox(),
      ),
    )
    const [first, second, third] = boxes.map((b) => {
      if (b === null) {
        throw new Error('A card is not visible')
      }
      return b
    })
    // One column: the same left edge and width, one under the other.
    expect(second.x).toBe(first.x)
    expect(third.x).toBe(first.x)
    expect(second.width).toBe(first.width)
    expect(second.y).toBeGreaterThan(first.y + first.height - 1)
    expect(third.y).toBeGreaterThan(second.y + second.height - 1)
    // As wide as the content: the window less the page's margins.
    expect(first.width).toBeGreaterThan(390 - 2 * 24)

    await expect(
      page.getByRole('navigation', { name: 'Main navigation' }),
    ).toBeVisible()
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })
})
