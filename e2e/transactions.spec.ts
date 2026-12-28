import { expect, test, type Page } from '@playwright/test'
import { ownerWithFlat } from './support/sharing'
import { waitForHydration } from './support/sign-in'
import {
  entriesTable,
  entryDetails,
  fillEntry,
  jpegPhoto,
  logEntry,
  pdfReceipt,
  twoExpenses,
} from './support/transactions'

// The browser's language is English, so the app is in English.

const thisYear = new Date().getFullYear()
const lastYear = String(thisYear - 1)

async function openEntries(page: Page, id: string) {
  await page.goto(`/properties/${id}/transactions`)
  await waitForHydration(page)
}

test.describe('The entries page', () => {
  test('Entries are grouped by month, newest first', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await logEntry(page, id, {
      category: 'Annual repair',
      amount: '145,50',
      date: `12/11/${lastYear}`,
    })
    await logEntry(page, id, {
      type: 'Income',
      category: 'Water charges from the tenant',
      amount: '40',
      date: `03/11/${lastYear}`,
    })
    await logEntry(page, id, {
      category: 'Insurance',
      amount: '186',
      date: `28/10/${lastYear}`,
    })

    // Saving shows the year of the entry.
    await expect(page.getByRole('button', { name: lastYear })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    const totals = page.getByRole('region', {
      name: "Totals of the year's entries",
    })
    await expect(totals).toContainText('+€40.00')
    await expect(totals).toContainText('-€331.50')
    const november = page
      .getByRole('region', { name: `November ${lastYear}` })
      .getByRole('listitem')
    await expect(november).toHaveCount(2)
    await expect(november.first()).toContainText('Annual repair')
    await expect(november.nth(1)).toContainText('Water charges from the tenant')
    await expect(
      page
        .getByRole('region', { name: `October ${lastYear}` })
        .getByRole('listitem'),
    ).toContainText('Insurance')
  })

  test('Opening the entries page from the details page', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/properties/${id}`)
    await waitForHydration(page)

    await page
      .getByRole('region', { name: 'Latest entries' })
      .getByRole('link', { name: 'All' })
      .click()

    await expect(page).toHaveURL(new RegExp(`/properties/${id}/transactions$`))
    await expect(
      page.getByRole('heading', { name: 'Entries', exact: true }),
    ).toBeVisible()
    await expect(page.getByText('Kuusikuja 3 B 12')).toBeVisible()
  })

  test('A flat without entries', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await openEntries(page, id)

    await expect(
      page.getByRole('heading', {
        name: `No entries for ${String(thisYear)}`,
      }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: String(thisYear) }),
    ).toHaveAttribute('aria-pressed', 'true')
  })
})

test.describe('Logging an entry', () => {
  test('Logging an annual repair', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await openEntries(page, id)
    await page.getByRole('link', { name: 'New entry' }).click()
    await waitForHydration(page)
    await expect(page.getByText('Kuusikuja 3 B 12')).toBeVisible()

    await fillEntry(page, {
      category: 'Annual repair',
      amount: '145,50',
      date: `12/11/${lastYear}`,
      note: 'Putkimies, keittiön hana',
    })
    await page.getByRole('button', { name: 'Save expense' }).click()

    const row = page
      .getByRole('region', { name: `November ${lastYear}` })
      .getByRole('listitem')
    await expect(row).toContainText('Annual repair')
    await expect(row).toContainText('Putkimies, keittiön hana')
    await expect(row).toContainText('-€145.50')
  })
})

test.describe('Entry categories', () => {
  test('The chosen category shows its tax hint', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/transactions/new?propertyId=${id}`)
    await waitForHydration(page)

    await page
      .getByRole('button', { name: 'Annual repair', exact: true })
      .click()

    await expect(page.getByRole('status')).toContainText('Deductible expense')
    await expect(page.getByRole('status')).toContainText(
      'An improvement is not an annual repair.',
    )
  })
})

test.describe('Attaching a receipt', () => {
  test('Logging an expense with a receipt photo', async ({ page }) => {
    const id = await ownerWithFlat(page)
    const photo = await jpegPhoto(page, 4000, 3000)
    await logEntry(page, id, {
      category: 'Annual repair',
      amount: '145,50',
      date: `12/11/${lastYear}`,
      receipt: photo,
    })

    const row = page.getByRole('listitem').filter({ hasText: 'Annual repair' })
    await expect(
      row.getByRole('img', { name: 'Receipt attached' }),
    ).toBeVisible()
    await row.getByRole('link').click()
    const image = page
      .getByRole('button', {
        name: 'Open the receipt full screen',
      })
      .locator('img')
    const src = await image.getAttribute('src')
    const size = await page.evaluate(async (url) => {
      const blob = await (await fetch(url ?? '')).blob()
      const bitmap = await createImageBitmap(blob)
      return [bitmap.width, bitmap.height, blob.type]
    }, src)
    expect(size).toEqual([2000, 1500, 'image/jpeg'])
  })
})

test.describe('Entry details', () => {
  test('The details of an expense', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await logEntry(page, id, {
      category: 'Annual repair',
      amount: '145,50',
      date: `12/11/${lastYear}`,
      note: 'Putkimies, keittiön hana',
      receipt: pdfReceipt(),
    })
    await page.getByRole('listitem').getByRole('link').click()

    await expect(page.getByRole('heading', { name: 'Expense' })).toBeVisible()
    await expect(entryDetails(page).getByText('-€145.50')).toBeVisible()
    await expect(
      entryDetails(page).getByText('Deductible', { exact: true }),
    ).toBeVisible()
    await expect(
      entryDetails(page).getByText(`12/11/${lastYear}`),
    ).toBeVisible()
    await expect(
      entryDetails(page).getByText(`${lastYear} · Expenses for annual repairs`),
    ).toBeVisible()
    await expect(entryDetails(page).getByText(/^You, /)).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Open the PDF receipt' }),
    ).toBeVisible()
  })
})

test.describe('Choosing how an improvement is deducted', () => {
  test('A new improvement starts on the ten-year deduction', async ({
    page,
  }) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/transactions/new?propertyId=${id}`)
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Improvement', exact: true }).click()

    const choice = page.getByRole('group', { name: 'How it is deducted' })
    await expect(
      choice.getByRole('button', {
        name: 'Straight-line depreciation over 10 years',
      }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(
      page.getByText(
        /Straight-line depreciation is deducted only in the years you claim it/,
      ),
    ).toBeVisible()
  })

  test('saving and changing the choice through the form', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await logEntry(page, id, {
      category: 'Improvement',
      amount: '8 400',
      date: `12/03/${lastYear}`,
      note: 'Keittiöremontti',
      deduction: 'Added to the acquisition cost',
    })
    await page.getByRole('listitem').getByRole('link').click()
    await expect(page.getByText('Added to the acquisition cost')).toBeVisible()
    await expect(page.getByText('Not on form 7H')).toBeVisible()

    await page.getByRole('link', { name: 'Edit' }).click()
    await waitForHydration(page)
    await page
      .getByRole('group', { name: 'How it is deducted' })
      .getByRole('button', { name: 'Straight-line depreciation over 10 years' })
      .click()
    await page.getByRole('button', { name: 'Save changes' }).click()

    await expect(
      page.getByText('Straight-line depreciation over 10 years'),
    ).toBeVisible()
    await expect(
      page.getByText(
        `Tax years ${lastYear}–${String(thisYear + 8)} · row 2.5, Other costs`,
      ),
    ).toBeVisible()
  })
})

test.describe('Viewing and downloading a receipt', () => {
  test('Opening a receipt full screen', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await logEntry(page, id, {
      category: 'Annual repair',
      amount: '145,50',
      date: `12/11/${lastYear}`,
      receipt: await jpegPhoto(page, 800, 600),
    })
    await page.getByRole('listitem').getByRole('link').click()

    await page
      .getByRole('button', { name: 'Open the receipt full screen' })
      .click()

    const dialog = page.getByRole('dialog', { name: 'Receipt' })
    await expect(dialog).toBeVisible()
    await expect(
      dialog.getByRole('link', { name: 'Download the receipt' }),
    ).toHaveAttribute('href', /\/api\/receipts\/.+\?download=1$/)
    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect(dialog).toBeHidden()
  })
})

/** Opens the only entry's details from the Entries page, then Edit. */
async function editOnlyEntry(page: Page) {
  await page.getByRole('listitem').getByRole('link').click()
  await page.getByRole('link', { name: 'Edit' }).click()
  await waitForHydration(page)
}

const receiptSrc = (page: Page) =>
  page
    .getByRole('button', { name: 'Open the receipt full screen' })
    .locator('img')
    .getAttribute('src')

test.describe('Editing an entry', () => {
  test('Correcting the amount', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await logEntry(page, id, {
      category: 'Annual repair',
      amount: '145,50',
      date: `12/11/${lastYear}`,
      note: 'Putkimies',
    })
    await editOnlyEntry(page)

    await page.getByRole('textbox', { name: 'Amount' }).fill('154,50')
    await page.getByRole('button', { name: 'Save changes' }).click()

    await expect(page.getByRole('heading', { name: 'Expense' })).toBeVisible()
    await expect(entryDetails(page).getByText('-€154.50')).toBeVisible()
    await expect(entryDetails(page).getByText('Putkimies')).toBeVisible()
  })

  test('Replacing the receipt deletes the old file', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await logEntry(page, id, {
      category: 'Annual repair',
      amount: '145,50',
      date: `12/11/${lastYear}`,
      receipt: await jpegPhoto(page, 800, 600),
    })
    await page.getByRole('listitem').getByRole('link').click()
    const oldSrc = await receiptSrc(page)
    await page.getByRole('link', { name: 'Edit' }).click()
    await waitForHydration(page)

    await page
      .getByLabel('Take a photo or choose a file')
      .setInputFiles(await jpegPhoto(page, 600, 800))
    await page.getByRole('button', { name: 'Save changes' }).click()

    await expect(page.getByRole('heading', { name: 'Expense' })).toBeVisible()
    // The details may show the cached entry until its reload finishes.
    await expect.poll(() => receiptSrc(page)).not.toBe(oldSrc)
    const newSrc = await receiptSrc(page)
    expect((await page.request.get(oldSrc ?? '')).status()).toBe(404)
    expect((await page.request.get(newSrc ?? '')).status()).toBe(200)
  })
})

test.describe('Deleting an entry', () => {
  test('Deleting an entry with its receipt', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await logEntry(page, id, {
      category: 'Annual repair',
      amount: '145,50',
      date: `12/11/${lastYear}`,
      receipt: await jpegPhoto(page, 800, 600),
    })
    await page.getByRole('listitem').getByRole('link').click()
    const src = await receiptSrc(page)
    await page.getByRole('link', { name: 'Edit' }).click()
    await waitForHydration(page)

    await page.getByRole('button', { name: 'Delete entry' }).click()
    await page
      .getByRole('dialog', { name: 'Delete this entry?' })
      .getByRole('button', { name: 'Delete' })
      .click()

    await expect(
      page.getByRole('heading', { name: `No entries for ${lastYear}` }),
    ).toBeVisible()
    expect((await page.request.get(src ?? '')).status()).toBe(404)
  })
})

test.describe('The entries as a table on wide screens', () => {
  test('A phone lists every entry', async ({ page }) => {
    const id = await ownerWithFlat(page)
    const year = await twoExpenses(page, id)
    await page.goto(
      `/properties/${id}/transactions?year=${String(year)}&category=insurance`,
    )
    await waitForHydration(page)

    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(2)
    await expect(entriesTable(page)).toHaveCount(0)
    await expect(
      page.getByRole('group', { name: 'Show by category' }),
    ).toHaveCount(0)
  })
})

test.describe("An entry's details beside the entries on wide screens", () => {
  test("An entry's details on a phone", async ({ page }) => {
    const id = await ownerWithFlat(page)
    await twoExpenses(page, id)
    await page.getByRole('link', { name: /Putkimies/ }).click()

    await expect(
      page.getByRole('heading', { level: 1, name: 'Expense' }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Back to entries' }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Close' })).toHaveCount(0)
    await expect(entriesTable(page)).toHaveCount(0)
    await expect(
      page.getByRole('heading', { name: 'Entries', exact: true }),
    ).toHaveCount(0)
  })
})

test.describe('The receipt beside the entry form on wide screens', () => {
  test('The entry form on a phone', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/transactions/new?propertyId=${id}`)
    await waitForHydration(page)
    const photo = await jpegPhoto(page, 600, 900)
    await page.getByLabel('Take a photo or choose a file').setInputFiles(photo)

    await expect(page.getByText(photo.name, { exact: true })).toBeVisible()
    await expect(page.getByAltText(/^Receipt /)).toBeHidden()
  })

  test('a phone does not fetch the stored receipt for the edit form', async ({
    page,
  }) => {
    const id = await ownerWithFlat(page)
    await logEntry(page, id, {
      category: 'Annual repair',
      amount: '145,50',
      date: '03/11/2025',
      note: 'Putkimies',
      receipt: await jpegPhoto(page, 600, 900),
    })
    await page.goto(`/properties/${id}/transactions?year=2025`)
    await page.getByRole('link', { name: /Putkimies/ }).click()
    await expect(page).toHaveURL(/\/transactions\/[0-9a-f-]{36}/)
    const { pathname } = new URL(page.url())
    // Away from the details, which do show the receipt.
    await page.goto('/account')
    const fetched: string[] = []
    page.on('request', (request) => {
      if (request.url().includes('/api/receipts/')) {
        fetched.push(request.url())
      }
    })
    // Waits for the page's images, those a browser fetches.
    await page.goto(`${pathname}/edit`)
    await waitForHydration(page)
    await expect(page.getByRole('textbox', { name: 'Amount' })).toHaveValue(
      /145/,
    )
    await expect(page.locator('img[src^="/api/receipts/"]')).toBeHidden()
    expect(fetched).toEqual([])
  })
})
