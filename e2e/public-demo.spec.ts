import { expect, test } from '@playwright/test'
import { checkAccessibility } from './support/axe'
import { downloadExport } from './support/data-export'
import {
  demoBand,
  demoPeople,
  enterAs,
  playDemo,
  SHARED_FLAT,
  type DemoPeople,
} from './support/demo'
import { card, kuusikuja } from './support/flats'
import { chooseReceipt, openNewEntry } from './support/receipts'
import { signIn, uniqueEmail, waitForHydration } from './support/sign-in'
import { fillEntry, jpegPhoto } from './support/transactions'
import { FINNISH, NOTHING_SAVED } from './support/language'

// The demo saves nothing, so one pair of people serves all the tests of a
// worker.
let people: DemoPeople

test.beforeAll(async ({ browser }) => {
  people = await demoPeople(browser)
})

test.beforeEach(async ({ page }) => {
  await playDemo(page, people)
})

const signUp = (language: 'fi' | 'en') =>
  `https://kotivalo.app/sign-in?language=${language}`

const expense = {
  category: 'Insurance',
  amount: '120,00',
  date: '05/01/2026',
}

test.describe('Entering the demo without an account', () => {
  test('A visitor enters as Annika', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/demo$/)
    await page.getByRole('button', { name: /^Annika/ }).click()

    await expect(card(page, SHARED_FLAT.streetAddress)).toBeVisible()
    await expect(page.getByRole('textbox')).toHaveCount(0)
  })

  test('A page address without a role leads to the role page', async ({
    page,
  }) => {
    for (const path of ['/statistics', '/sign-in']) {
      await page.goto(path)
      await expect(page).toHaveURL(/\/demo$/)
    }
  })

  test.describe('without a chosen language', () => {
    test.use({ locale: 'en-US', storageState: NOTHING_SAVED })

    test('The role page is in Finnish without a choice', async ({ page }) => {
      await page.goto('/')
      await expect(page).toHaveURL(/\/demo$/)
      await expect(page.locator('html')).toHaveAttribute('lang', 'fi')
    })

    test('The language comes along from the front page', async ({ page }) => {
      await page.goto('/?language=sv')
      await expect(page).toHaveURL(/\/demo$/)
      await expect(page.locator('html')).toHaveAttribute('lang', 'sv')
    })
  })

  test('Choosing the language before entering', async ({ page }) => {
    await page.goto('/demo')
    await waitForHydration(page)
    await page.getByRole('button', { name: /Language/ }).click()
    await page.getByRole('menuitem', { name: 'Svenska' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'sv')
    await page.getByRole('button', { name: /^Oskari/ }).click()

    await expect(card(page, kuusikuja.streetAddress)).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'sv')
  })

  test('An unknown role is no one', async ({ page, context }) => {
    await context.addCookies([
      { name: 'kotivalo_demo', value: 'admin', url: 'http://localhost:4173' },
    ])
    await page.goto('/')

    await expect(page).toHaveURL(/\/demo$/)
  })

  test('The role page exists only in the demo', async ({ page }) => {
    await page.setExtraHTTPHeaders({})
    await page.goto('/demo')

    await expect(
      page.getByRole('heading', { level: 1, name: 'Page not found' }),
    ).toBeVisible()
  })
})

test.describe('The band names the demo and the role', () => {
  test.use(FINNISH)

  test('The band names Annika', async ({ page }, testInfo) => {
    await page.goto('/demo')
    await checkAccessibility(page, testInfo, 'role page')
    await enterAs(page, 'Annika')

    const band = demoBand(page)
    await expect(band).toContainText('Demo · Annika · Kotivalo Plus')
    await expect(
      band.getByRole('link', { name: 'Luo ilmainen tili' }),
    ).toHaveAttribute('href', signUp('fi'))
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    ).toBe(0)
    await checkAccessibility(page, testInfo, 'flats list with the band')
  })

  test('Changing the role', async ({ page }) => {
    await enterAs(page, 'Annika')
    await demoBand(page).getByRole('link', { name: 'Vaihda roolia' }).click()
    await page.getByRole('button', { name: /^Oskari/ }).click()

    await expect(card(page, kuusikuja.streetAddress)).toBeVisible()
    await expect(demoBand(page)).toContainText('Oskari · Ilmaisversio')
  })

  test('Changing the role in another tab', async ({ page, context }) => {
    await enterAs(page, 'Annika')
    const other = await context.newPage()
    await playDemo(other, people)
    await enterAs(other, 'Oskari')

    // Within the open page, without loading it again.
    await page.getByRole('link', { name: 'Tili', exact: true }).click()
    await expect(page).toHaveURL(/\/account$/)
    await expect(demoBand(page)).toContainText('Oskari · Ilmaisversio')
  })

  test('No band outside the demo', async ({ page }) => {
    await page.setExtraHTTPHeaders({})
    await signIn(page, uniqueEmail('tuotanto'), 'Testi')

    await expect(demoBand(page)).toHaveCount(0)
  })
})

test.describe('The demo saves nothing', () => {
  test('A refused change leaves the data as it was', async ({ page }) => {
    await enterAs(page, 'Annika')
    await openNewEntry(page, people.sharedFlatId)
    await fillEntry(page, expense)
    await page.getByRole('button', { name: 'Save expense' }).click()
    await expect(page.getByRole('alert')).toContainText(
      "The demo doesn't save changes",
    )

    await page.goto(`/properties/${people.sharedFlatId}/transactions`)
    await expect(
      page.getByRole('heading', { name: 'Entries', exact: true }),
    ).toBeVisible()
    await expect(page.getByText('120.00')).toHaveCount(0)
  })
})

test.describe('A refused change leads to a free account', () => {
  test('Saving an entry in the demo', async ({ page }) => {
    await enterAs(page, 'Annika')
    await openNewEntry(page, people.sharedFlatId)
    await fillEntry(page, expense)
    await page.getByRole('button', { name: 'Save expense' }).click()

    const alert = page.getByRole('alert')
    await expect(alert).toContainText("The demo doesn't save changes")
    await expect(
      alert.getByRole('link', { name: 'Create a free account' }),
    ).toHaveAttribute('href', signUp('en'))
    await expect(page.getByRole('textbox', { name: 'Amount' })).toHaveValue(
      '120,00',
    )
  })

  test("Opening a payment's return address in the demo", async ({ page }) => {
    await enterAs(page, 'Annika')
    for (const path of ['/plus/ready', '/account?subscription=updated']) {
      const response = await page.goto(path)
      expect(response?.status()).toBe(200)
      await expect(page).toHaveURL(/\/account$/)
      await expect(
        page.getByRole('heading', { level: 1, name: 'Account' }),
      ).toBeVisible()
    }
  })

  test('Choosing a receipt in the demo', async ({ page }) => {
    await enterAs(page, 'Annika')
    await openNewEntry(page, people.sharedFlatId)
    await chooseReceipt(page, await jpegPhoto(page, 900, 1200))

    await expect(page.getByRole('alert')).toContainText(
      'The demo sends nothing to AI',
    )
    await expect(page.getByText(/couldn't be read/i)).toHaveCount(0)
  })

  test('Asking a tax question in the demo', async ({ page }) => {
    await enterAs(page, 'Annika')
    await page.goto('/year-summary/ask')
    await waitForHydration(page)
    const question = page.getByRole('textbox', {
      name: 'Ask in your own words',
    })
    await question.fill('Voinko vähentää 900 euron jääkaapin kerralla?')
    await page.getByRole('button', { name: 'Ask', exact: true }).click()

    await expect(page.getByRole('alert')).toContainText(
      'The demo sends nothing to AI',
    )
    await expect(question).toHaveValue(
      'Voinko vähentää 900 euron jääkaapin kerralla?',
    )
    const ready = page.getByRole('button', { expanded: false }).last()
    await ready.click()
    await expect(page.getByRole('button', { expanded: true })).toHaveCount(1)
  })
})

test.describe("What works in the visitor's browser in the demo", () => {
  test("Changing the language on the demo's account page", async ({ page }) => {
    await enterAs(page, 'Annika')
    await page.goto('/account')
    await waitForHydration(page)
    await page
      .getByRole('group', { name: 'Language' })
      .getByRole('button', { name: 'Suomi' })
      .click()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Tili' }),
    ).toBeVisible()

    await enterAs(page, 'Oskari')
    await expect(page.locator('html')).toHaveAttribute('lang', 'fi')
  })

  test('Changing the appearance in the demo', async ({ page }) => {
    await enterAs(page, 'Annika')
    await page.goto('/account')
    await waitForHydration(page)
    await page
      .getByRole('group', { name: 'Appearance' })
      .getByRole('button', { name: 'Dark' })
      .click()
    const html = page.locator('html')
    await expect(html).toHaveAttribute('data-color-scheme', 'dark')

    await page.goto('/')
    await expect(html).toHaveAttribute('data-color-scheme', 'dark')
  })

  test("Downloading one's data in the demo", async ({ page }) => {
    await enterAs(page, 'Annika')
    const downloaded = await downloadExport(page)

    expect(downloaded.fileName).toMatch(/\.zip$/)
    expect(Object.keys(downloaded.files).length).toBeGreaterThan(0)
  })

  test('No sign-out and no installing in the demo', async ({ page }) => {
    await enterAs(page, 'Oskari')
    for (const path of ['/account', '/']) {
      await page.goto(path)
      await waitForHydration(page)
      await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCount(
        0,
      )
      await expect(
        page.getByRole('heading', { name: 'App', exact: true }),
      ).toHaveCount(0)
      await expect(page.getByRole('region', { name: /install/i })).toHaveCount(
        0,
      )
      await expect(page.locator('link[rel="manifest"]')).toHaveCount(0)
    }
  })
})
