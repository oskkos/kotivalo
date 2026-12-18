import { expect, test, type Page } from '@playwright/test'
import { checkAccessibility } from './support/axe'
import { addFlat, flatId, kuusikuja } from './support/flats'
import { setPlus } from './support/plus'
import {
  ACCOUNT,
  downloadedBytes,
  openDownload,
  openRentAccount,
  openTenancy,
  rentInvoiceCard,
  saveRentAccount,
  setRentAccount,
} from './support/rent-invoices'
import { accepted, coOwned, grantRecording } from './support/sharing'
import { signIn, uniqueEmail } from './support/sign-in'
import { addTenant, aino } from './support/tenancies'
import { addEndedTenancy } from './support/deposits'

// The browser's language is English, so the app is in English.

/** A new owner named Annika with Plus, a flat and Aino as its tenant. */
async function annikaWithAino(page: Page) {
  const email = uniqueEmail('lasku')
  await signIn(page, email, 'Annika')
  await setPlus(page.request, email)
  await addFlat(page, { ...kuusikuja, ownedSince: '12/06/2022' })
  const id = await flatId(page, kuusikuja.streetAddress)
  await addTenant(page, id, aino)
  return { id, email }
}

test.describe("Setting a tenancy's rent account", () => {
  test('Setting the account', async ({ page }) => {
    const { id } = await annikaWithAino(page)
    await openTenancy(page, id)

    await setRentAccount(page)

    const card = rentInvoiceCard(page)
    await expect(card).toContainText('FI21 1234 5600 0007 85')
    await expect(card).toContainText('Annika Laine')
    await expect(card.getByRole('button', { name: 'Edit' })).toBeVisible()
  })

  test('A mistyped IBAN is refused', async ({ page }) => {
    const { id } = await annikaWithAino(page)
    await openTenancy(page, id)
    await openRentAccount(page)

    await saveRentAccount(page, {
      iban: 'FI21 1234 5600 0007 86',
      holder: 'Annika Laine',
    })

    await expect(page.getByText(/Check the account number/)).toBeVisible()
    await page.getByRole('button', { name: 'Cancel' }).click()
    await expect(rentInvoiceCard(page)).not.toContainText('FI21')
  })

  test('A foreign IBAN is refused', async ({ page }) => {
    const { id } = await annikaWithAino(page)
    await openTenancy(page, id)
    await openRentAccount(page)

    await saveRentAccount(page, {
      iban: 'SE45 5000 0000 0583 9825 7466',
      holder: 'Annika Laine',
    })

    await expect(page.getByText(/Check the account number/)).toBeVisible()
  })

  test("A member can't set the account", async ({ page, browser }) => {
    const { id, jussi } = await accepted(page, browser, { plus: true })
    await addTenant(page, id, aino)
    await grantRecording(page, id)

    await openTenancy(jussi, id)

    const card = rentInvoiceCard(jussi)
    await expect(card).toContainText('An owner adds the account')
    await expect(card.getByRole('button', { name: /^Add/ })).toHaveCount(0)
    await expect(card.getByRole('button', { name: 'Edit' })).toHaveCount(0)
  })
})

test.describe('The rent invoice card on the tenancy page', () => {
  test('The card with an account', async ({ page }) => {
    const { id } = await annikaWithAino(page)
    await openTenancy(page, id)
    await setRentAccount(page)

    await page.reload()

    const card = rentInvoiceCard(page)
    await expect(card).toContainText('Annika Laine')
    await expect(card).toContainText('FI21 1234 5600 0007 85')
    // A reference of nine digits in groups of five, and no RF form.
    await expect(card.getByText(/^\d{4} \d{5}$/)).toBeVisible()
    await expect(card.getByText(/^RF\d{2} /)).toHaveCount(0)
    await expect(card.getByRole('button', { name: 'Edit' })).toBeVisible()
  })

  test('The card without an account', async ({ page }) => {
    const { id } = await annikaWithAino(page)
    await openTenancy(page, id)

    const card = rentInvoiceCard(page)
    await expect(
      card.getByText('A rent invoice needs the account the rent is paid to.'),
    ).toBeVisible()
    await expect(
      card.getByRole('button', { name: "Add the payee's account" }),
    ).toBeVisible()
    await expect(
      card.getByRole('button', { name: 'Download invoice' }),
    ).toHaveCount(0)
  })

  test("A member with recording rights downloads but doesn't edit", async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await accepted(page, browser, { plus: true })
    await addTenant(page, id, aino)
    await openTenancy(page, id)
    await setRentAccount(page)
    await grantRecording(page, id)

    await openTenancy(jussi, id)

    const card = rentInvoiceCard(jussi)
    await expect(card).toContainText('FI21 1234 5600 0007 85')
    await expect(
      card.getByRole('button', { name: 'Download invoice' }),
    ).toBeVisible()
    await expect(card.getByRole('button', { name: 'Edit' })).toHaveCount(0)
  })

  test('A member without recording rights only sees', async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await accepted(page, browser, { plus: true })
    await addTenant(page, id, aino)
    await openTenancy(page, id)
    await setRentAccount(page)

    await openTenancy(jussi, id)

    const card = rentInvoiceCard(jussi)
    await expect(card).toContainText('Annika Laine')
    await expect(
      card.getByRole('button', { name: 'Download invoice' }),
    ).toHaveCount(0)
    await expect(card.getByRole('button', { name: 'Edit' })).toHaveCount(0)
  })

  test('A vacant flat has no card', async ({ page }) => {
    const email = uniqueEmail('lasku')
    await signIn(page, email, 'Annika')
    await setPlus(page.request, email)
    await addFlat(page, { ...kuusikuja, ownedSince: '12/06/2022' })
    const id = await flatId(page, kuusikuja.streetAddress)
    await addEndedTenancy(page, id)

    await openTenancy(page, id)

    await expect(rentInvoiceCard(page)).toHaveCount(0)
  })
})

test.describe('Rent invoices come with Kotivalo Plus', () => {
  test('A free user sees the Plus card', async ({ page }) => {
    await signIn(page, uniqueEmail('lasku'), 'Pekka')
    await addFlat(page, { ...kuusikuja, ownedSince: '12/06/2022' })
    const id = await flatId(page, kuusikuja.streetAddress)
    await addTenant(page, id, { ...aino, name: 'Liisa Niemi' })
    await openTenancy(page, id)

    const card = rentInvoiceCard(page)
    await expect(
      card.getByText(
        'The reference number and the rent invoice come with Kotivalo Plus.',
      ),
    ).toBeVisible()
    await expect(card.getByRole('button')).toHaveCount(0)
  })

  test("A co-owner's Plus opens the card", async ({ page, browser }) => {
    const { id, jussi } = await coOwned(page, browser, { plus: true })
    await addTenant(page, id, aino)

    await openTenancy(jussi, id)

    await expect(
      rentInvoiceCard(jussi).getByRole('button', {
        name: "Add the payee's account",
      }),
    ).toBeVisible()
  })

  test('The account returns with Plus', async ({ page }) => {
    const { id, email } = await annikaWithAino(page)
    await openTenancy(page, id)
    await setRentAccount(page)
    await setPlus(page.request, email, false)

    await page.reload()
    const card = rentInvoiceCard(page)
    await expect(card).not.toContainText('FI21')
    await expect(card).toContainText('come with Kotivalo Plus')

    await setPlus(page.request, email)
    await page.reload()
    await expect(rentInvoiceCard(page)).toContainText('FI21 1234 5600 0007 85')
  })
})

test.describe("Recording a flat's changes", () => {
  test('Setting a rent account is recorded', async ({ page }) => {
    const { id } = await annikaWithAino(page)
    await openTenancy(page, id)
    await setRentAccount(page, ACCOUNT)

    await page.goto(`/properties/${id}`)

    await expect(
      page.getByRole('region', { name: 'Latest changes' }),
    ).toContainText("Payee's account saved")
  })
})

/** A tenancy with the account set, on the Tenancy page. */
async function withAccount(page: Page) {
  const { id } = await annikaWithAino(page)
  await openTenancy(page, id)
  await setRentAccount(page)
  return id
}

test.describe("Downloading a month's rent invoice", () => {
  test('Downloading the invoice', async ({ page }, testInfo) => {
    await withAccount(page)
    const dialog = await openDownload(page)
    await checkAccessibility(page, testInfo, 'download dialog')
    const month = await dialog.getByLabel('Month', { exact: true }).inputValue()

    const download = page.waitForEvent('download')
    await dialog.getByRole('button', { name: 'Download PDF' }).click()
    const file = await download

    expect(file.suggestedFilename()).toBe(
      `rent-invoice-${month}-kuusikuja-3-b-12.pdf`,
    )
    expect((await downloadedBytes(file)).subarray(0, 4).toString()).toBe('%PDF')
  })

  // The service worker answers /assets/* itself, past the route below.
  test.describe('with the connection lost', () => {
    test.use({ serviceWorkers: 'block' })

    test('A failed download', async ({ page }) => {
      await withAccount(page)
      const dialog = await openDownload(page)
      await page.route('**/assets/rent-render*.js', (route) => route.abort())

      await dialog.getByRole('button', { name: 'Download PDF' }).click()

      await expect(dialog.getByText('No connection')).toBeVisible()
      await expect(
        dialog.getByRole('button', { name: 'Download PDF' }),
      ).toBeEnabled()
    })
  })
})

test.describe('Downloading a payment schedule', () => {
  test('A year’s schedule', async ({ page }) => {
    await withAccount(page)
    const dialog = await openDownload(page)
    await dialog.getByRole('button', { name: 'Payment schedule' }).click()
    const from = await dialog
      .getByLabel('First month', { exact: true })
      .inputValue()
    const to = await dialog
      .getByLabel('Last month', { exact: true })
      .inputValue()

    const download = page.waitForEvent('download')
    await dialog.getByRole('button', { name: 'Download PDF' }).click()
    const file = await download

    expect(file.suggestedFilename()).toBe(
      `payment-schedule-${from}-${to}-kuusikuja-3-b-12.pdf`,
    )
    expect((await downloadedBytes(file)).subarray(0, 4).toString()).toBe('%PDF')
  })

  test('A reversed period is refused', async ({ page }) => {
    await withAccount(page)
    const dialog = await openDownload(page)
    await dialog.getByRole('button', { name: 'Payment schedule' }).click()
    const last = dialog.getByLabel('Last month', { exact: true })
    const values = await last
      .locator('option')
      .evaluateAll((options) =>
        options.map((option) => (option as HTMLOptionElement).value),
      )
    await dialog
      .getByLabel('First month', { exact: true })
      .selectOption(values[values.length - 1] ?? '')
    await last.selectOption(values[0] ?? '')
    let downloaded = false
    page.on('download', () => {
      downloaded = true
    })

    await dialog.getByRole('button', { name: 'Download PDF' }).click()

    await expect(
      dialog.getByText("The last month can't be before the first."),
    ).toBeVisible()
    expect(downloaded).toBe(false)
  })

  test('A period longer than twelve months is refused', async ({ page }) => {
    await withAccount(page)
    const dialog = await openDownload(page)
    await dialog.getByRole('button', { name: 'Payment schedule' }).click()
    const first = dialog.getByLabel('First month', { exact: true })
    const values = await first
      .locator('option')
      .evaluateAll((options) =>
        options.map((option) => (option as HTMLOptionElement).value),
      )
    await first.selectOption(values[0] ?? '')
    await dialog
      .getByLabel('Last month', { exact: true })
      .selectOption(values[12] ?? '')
    let downloaded = false
    page.on('download', () => {
      downloaded = true
    })

    await dialog.getByRole('button', { name: 'Download PDF' }).click()

    await expect(
      dialog.getByText('A payment schedule can have at most 12\u00a0months.'),
    ).toBeVisible()
    expect(downloaded).toBe(false)
  })
})

test.describe('The language of a rent invoice', () => {
  test("The language defaults to the user's own", async ({ page }) => {
    await withAccount(page)
    const dialog = await openDownload(page)

    await expect(
      dialog.getByLabel('Language of the PDF', { exact: true }),
    ).toHaveValue('en')
  })

  test('A Swedish invoice from the English app', async ({ page }) => {
    await withAccount(page)
    const dialog = await openDownload(page)
    const month = await dialog.getByLabel('Month', { exact: true }).inputValue()
    await dialog
      .getByLabel('Language of the PDF', { exact: true })
      .selectOption('sv')

    const download = page.waitForEvent('download')
    await dialog.getByRole('button', { name: 'Download PDF' }).click()

    expect((await download).suggestedFilename()).toBe(
      `hyresfaktura-${month}-kuusikuja-3-b-12.pdf`,
    )
  })
})
