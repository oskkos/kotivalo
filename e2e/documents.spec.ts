import { expect, test, type Page } from '@playwright/test'
import { accepted, ownerWithFlat } from './support/sharing'
import { signIn, uniqueEmail, waitForHydration } from './support/sign-in'
import { addTenant, aino, fillTenant } from './support/tenancies'
import { jpegPhoto } from './support/transactions'
import {
  addDocument,
  documentDetails,
  fillDocument,
  openAddDocument,
  openDocuments,
  pdfFile,
} from './support/documents'

// The tests' language is English, so the app is in English.

const statement = {
  file: pdfFile('tilinpaatos_2025.pdf'),
  kind: 'Housing company paper',
  category: 'Financial statement',
  name: 'Tilinpäätös 2025',
  date: '28/04/2026',
}

async function openDocument(page: Page, flatId: string, id: string) {
  await page.goto(`/properties/${flatId}/documents/${id}`)
  await waitForHydration(page)
}

const save = (page: Page) =>
  page.getByRole('button', { name: 'Save document', exact: true })

test.describe('Adding a document', () => {
  test('Adding a financial statement', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await addDocument(page, flat, statement)

    await expect(
      page.getByRole('heading', { name: 'Tilinpäätös 2025', level: 1 }),
    ).toBeVisible()
    await expect(
      documentDetails(page).getByText('Housing company paper'),
    ).toBeVisible()
    await expect(
      documentDetails(page).getByText('Financial statement'),
    ).toBeVisible()
    await expect(documentDetails(page).getByText('28/04/2026')).toBeVisible()
    await expect(page.getByText(/tilinpaatos_2025\.pdf/)).toBeVisible()

    await openDocuments(page, flat)
    const group = page.getByRole('region', { name: 'Financial statements' })
    await expect(group.getByText('Tilinpäätös 2025')).toBeVisible()
  })

  test('The name is suggested from the file', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await openAddDocument(page, flat)
    await fillDocument(page, { file: pdfFile('Vastikkeet 2026.pdf') })

    await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue(
      'Vastikkeet 2026',
    )
    await expect(page.getByRole('button', { name: 'Other' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    const today = new Date()
    const dd = (n: number) => String(n).padStart(2, '0')
    await expect(
      page.getByRole('textbox', { name: 'Document date' }),
    ).toHaveValue(
      `${dd(today.getDate())}/${dd(today.getMonth() + 1)}/${String(today.getFullYear())}`,
    )
  })

  test('A document needs a name', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await openAddDocument(page, flat)
    await fillDocument(page, { file: pdfFile('a.pdf'), name: '' })
    await save(page).click()

    await expect(page.getByText('Give the document a name.')).toBeVisible()
    await expect(page).toHaveURL(/documents\/new$/)
  })

  test("A member can't add a document", async ({ page, browser }) => {
    const { id, jussi } = await accepted(page, browser)
    await openDocuments(jussi, id)
    await expect(jussi.getByRole('link', { name: 'Add document' })).toHaveCount(
      0,
    )
    // The add page sends a member back to the documents page.
    await jussi.goto(`/properties/${id}/documents/new`)
    await expect(jussi).toHaveURL(new RegExp(`/properties/${id}/documents$`))
  })

  test("Another flat's tenancy in the address is ignored", async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await addTenant(page, flat, aino)
    await page.goto(
      `/properties/${flat}/documents/new?kind=lease&tenancyId=00000000-0000-0000-0000-000000000000`,
    )
    await waitForHydration(page)
    await expect(
      page.getByRole('button', { name: 'Lease', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(
      page
        .getByRole('group', { name: 'Tenancy' })
        .getByRole('button', { name: /Aino Koski/ }),
    ).toHaveAttribute('aria-pressed', 'true')
  })
})

test.describe('Document files', () => {
  test('A photo is resized before upload', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await openAddDocument(page, flat)
    const photo = await jpegPhoto(page, 4000, 3000)
    await fillDocument(page, { file: photo, name: 'Vastikkeet 2026' })
    await save(page).click()
    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/)

    const src = await page
      .getByRole('button', { name: /Image of the document/ })
      .locator('img')
      .getAttribute('src')
    const size = await page.evaluate(async (url) => {
      const blob = await (await fetch(url ?? '')).blob()
      const bitmap = await createImageBitmap(blob)
      return { width: bitmap.width, height: bitmap.height }
    }, src)
    expect(Math.max(size.width, size.height)).toBeLessThanOrEqual(2000)
    expect(size.width).toBe(2000)
  })

  test('A PDF is stored as it is', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    const file = pdfFile('sopimus.pdf')
    await addDocument(page, flat, { file })
    const href = await page
      .getByRole('link', { name: 'Open PDF' })
      .getAttribute('href')
    const response = await page.request.get(href ?? '')
    expect(response.status()).toBe(200)
    expect(Buffer.from(await response.body())).toEqual(file.buffer)
  })

  test("A file that isn't an image or a PDF is refused", async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await openAddDocument(page, flat)
    await fillDocument(page, {
      file: {
        name: 'sopimus.pdf',
        mimeType: 'text/plain',
        buffer: Buffer.from('tämä on tekstiä'),
      },
    })
    await save(page).click()

    await expect(page.getByText(/must be an image/)).toBeVisible()
    await expect(page).toHaveURL(/documents\/new$/)
  })
})

test.describe("A lease's tenancy", () => {
  test('A lease names its tenancy', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await addTenant(page, flat, aino)
    await addDocument(page, flat, {
      file: pdfFile('vuokrasopimus_aino.pdf'),
      kind: 'Lease',
    })

    await expect(
      documentDetails(page).getByText('Tenancy: Aino Koski'),
    ).toBeVisible()
  })

  test('the tenancy is asked only for a lease', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await addTenant(page, flat, aino)
    await openAddDocument(page, flat)
    await expect(page.getByRole('group', { name: 'Tenancy' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Lease', exact: true }).click()
    const group = page.getByRole('group', { name: 'Tenancy' })
    await expect(
      group.getByRole('button', { name: /Aino Koski/ }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(
      group.getByRole('button', { name: 'No tenancy' }),
    ).toBeVisible()
  })
})

test.describe('The documents page', () => {
  test('A document named as its kind', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await addDocument(page, flat, {
      file: pdfFile('sopimus.pdf'),
      kind: 'Lease',
      name: 'Lease',
      date: '01/03/2025',
    })
    await addDocument(page, flat, {
      file: pdfFile('aino.pdf'),
      kind: 'Lease',
      name: 'Lease Aino Koski',
      date: '20/02/2025',
    })
    await openDocuments(page, flat)
    const rows = page
      .getByRole('region', { name: 'Leases' })
      .getByRole('listitem')
    await expect(rows.nth(0)).toContainText('Lease01/03/2025')
    await expect(rows.nth(0)).not.toContainText('Lease · ')
    await expect(rows.nth(1)).toContainText(
      'Lease Aino KoskiLease · 20/02/2025',
    )
  })

  test('Documents are grouped by kind, newest first', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await addDocument(page, flat, {
      file: pdfFile('a.pdf'),
      kind: 'Housing company paper',
      category: 'Financial statement',
      name: 'Tilinpäätös 2024',
      date: '30/04/2025',
    })
    await addDocument(page, flat, statement)
    await addDocument(page, flat, {
      file: pdfFile('c.pdf'),
      kind: 'Housing company paper',
      category: 'Minutes',
      name: 'Yhtiökokous 2026',
      date: '15/05/2026',
    })

    await openDocuments(page, flat)
    await expect(page.getByRole('heading', { level: 2 })).toHaveText([
      'Minutes',
      'Financial statements',
    ])
    await expect(
      page
        .getByRole('region', { name: 'Financial statements' })
        .getByRole('listitem'),
    ).toHaveText([/Tilinpäätös 2025/, /Tilinpäätös 2024/])
  })

  test('Charge invoices under their heading', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await addDocument(page, flat, {
      file: pdfFile('vastikkeet.pdf'),
      kind: 'Housing company paper',
      category: 'Charge notice or invoice',
      name: 'Vastikkeet 2026',
      date: '20/06/2026',
    })

    await openDocuments(page, flat)
    const group = page.getByRole('region', {
      name: 'Charge notices and invoices',
    })
    await expect(
      group.getByRole('link', { name: /Vastikkeet 2026/ }),
    ).toContainText('Charge notice or invoice · 20/06/2026')
  })

  test('A paper without a category', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await addDocument(page, flat, {
      file: pdfFile('kokouskutsu.pdf'),
      kind: 'Housing company paper',
      name: 'Kokouskutsu 2026',
      date: '02/03/2026',
    })

    await openDocuments(page, flat)
    const group = page.getByRole('region', { name: 'Housing company papers' })
    await expect(
      group.getByRole('link', { name: /Kokouskutsu 2026/ }),
    ).toContainText('Housing company paper · 02/03/2026')
  })

  test('Filtering by kind', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await addDocument(page, flat, statement)
    await addDocument(page, flat, {
      file: pdfFile('c.pdf'),
      kind: 'Housing company paper',
      category: 'Minutes',
      name: 'Yhtiökokous 2026',
    })
    await openDocuments(page, flat)
    await page.getByRole('button', { name: 'Minutes', exact: true }).click()

    await expect(page.getByText('Yhtiökokous 2026')).toBeVisible()
    await expect(page.getByText('Tilinpäätös 2025')).toHaveCount(0)
    await expect(page).toHaveURL(/group=minutes/)
  })

  test('A flat without documents', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await openDocuments(page, flat)

    await expect(page.getByText('No documents yet')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Add document' })).toBeVisible()
  })

  test("A member sees the documents but can't add", async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await accepted(page, browser)
    await addDocument(page, id, statement)
    await openDocuments(jussi, id)

    await expect(jussi.getByText('Tilinpäätös 2025')).toBeVisible()
    await expect(jussi.getByRole('link', { name: 'Add document' })).toHaveCount(
      0,
    )
    await expect(
      jussi.getByText(
        "You can't record anything for this flat. An owner can give you recording rights.",
      ),
    ).toBeVisible()
  })

  test("Another user can't open the documents page", async ({
    page,
    browser,
  }) => {
    const id = await ownerWithFlat(page)
    const stranger = await (await browser.newContext()).newPage()
    await signIn(stranger, uniqueEmail('stranger'), 'Stranger')
    await stranger.goto(`/properties/${id}/documents`)

    await expect(
      stranger.getByRole('heading', { name: 'Flat not found' }),
    ).toBeVisible()
  })
})

test.describe('Document details', () => {
  test('An owner opens a document', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await addDocument(page, flat, statement)

    await expect(
      documentDetails(page).getByText('Housing company paper'),
    ).toBeVisible()
    await expect(
      documentDetails(page).getByText('Financial statement'),
    ).toBeVisible()
    await expect(page.getByRole('link', { name: 'Download' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Edit' })).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Delete document' }),
    ).toBeVisible()
    await expect(page.getByText(/^Added by You on /)).toBeVisible()
  })

  test('a long name without spaces stays within the page', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    const name = 'Yhtiokokouksen_poytakirja_'.repeat(3)
    await addDocument(page, flat, { file: pdfFile('p.pdf'), name })

    const title = page.getByRole('heading', { name, level: 1 })
    await expect(title).toBeVisible()
    const box = await title.boundingBox()
    // Between the back button and the empty column on the right.
    expect(box?.x).toBeGreaterThanOrEqual(44)
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(390 - 44)
    // On one line, cut with an ellipsis.
    expect(box?.height).toBeLessThan(40)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390)
  })

  test('A member opens a document', async ({ page, browser }) => {
    const { id, jussi } = await accepted(page, browser)
    const documentId = await addDocument(page, id, statement)
    await openDocument(jussi, id, documentId)

    await expect(jussi.getByRole('link', { name: 'Download' })).toBeVisible()
    await expect(jussi.getByRole('link', { name: 'Edit' })).toHaveCount(0)
    await expect(
      jussi.getByRole('button', { name: 'Delete document' }),
    ).toHaveCount(0)
    await expect(jussi.getByText(/^Added by Annika on /)).toBeVisible()
  })

  test('A deleted document is not found', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    const id = await addDocument(page, flat, statement)
    await page.getByRole('button', { name: 'Delete document' }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete' })
      .click()
    await expect(page).toHaveURL(new RegExp(`/documents$`))

    await openDocument(page, flat, id)
    await expect(
      page.getByRole('heading', { name: 'Document not found' }),
    ).toBeVisible()
  })
})

test.describe('Viewing and downloading a document', () => {
  test('A member downloads a document', async ({ page, browser }) => {
    const { id, jussi } = await accepted(page, browser)
    const documentId = await addDocument(page, id, statement)
    const response = await jussi.request.get(
      `/api/documents/${documentId}?download=1`,
    )

    expect(response.status()).toBe(200)
    expect(response.headers()['content-disposition']).toContain(
      'attachment; filename="tilinpaatos_2025.pdf"',
    )
  })

  test("A user without access can't open a document's file", async ({
    page,
    browser,
  }) => {
    const flat = await ownerWithFlat(page)
    const documentId = await addDocument(page, flat, statement)
    const stranger = await (await browser.newContext()).newPage()
    await signIn(stranger, uniqueEmail('stranger'), 'Stranger')
    const response = await stranger.request.get(`/api/documents/${documentId}`)

    expect(response.status()).toBe(404)
    expect(await response.text()).toBe('Not found')
  })

  test('Opening an image document full screen', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await openAddDocument(page, flat)
    await fillDocument(page, {
      file: await jpegPhoto(page, 1200, 900),
      name: 'Vastikkeet 2026',
    })
    await save(page).click()
    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/)
    await page.getByRole('button', { name: /Image of the document/ }).click()

    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('img')).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeVisible()
    await expect(dialog.getByRole('link', { name: 'Download' })).toBeVisible()
  })
})

test.describe('Editing a document', () => {
  test('Renaming a document', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await addDocument(page, flat, statement)
    await page.getByRole('link', { name: 'Edit' }).click()
    await waitForHydration(page)
    await page
      .getByRole('textbox', { name: 'Name' })
      .fill('Tilinpäätös ja toimintakertomus 2025')
    await save(page).click()

    await expect(
      page.getByRole('heading', {
        name: 'Tilinpäätös ja toimintakertomus 2025',
        level: 1,
      }),
    ).toBeVisible()
    await expect(page.getByText(/tilinpaatos_2025\.pdf/)).toBeVisible()
  })

  test('Changing a housing company paper to another kind removes its category', async ({
    page,
  }) => {
    const flat = await ownerWithFlat(page)
    await addDocument(page, flat, statement)
    await page.getByRole('link', { name: 'Edit' }).click()
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Other', exact: true }).click()
    await save(page).click()

    await expect(page.getByRole('link', { name: 'Edit' })).toBeVisible()
    await expect(
      documentDetails(page).getByText('Financial statement'),
    ).toHaveCount(0)
    await openDocuments(page, flat)
    await expect(
      page.getByRole('region', { name: 'Other' }).getByText('Tilinpäätös 2025'),
    ).toBeVisible()
  })

  test('Changing a lease to another kind removes its tenancy', async ({
    page,
  }) => {
    const flat = await ownerWithFlat(page)
    await addTenant(page, flat, aino)
    await addDocument(page, flat, {
      file: pdfFile('sopimus.pdf'),
      kind: 'Lease',
    })
    await expect(
      documentDetails(page).getByText('Tenancy: Aino Koski'),
    ).toBeVisible()
    await page.getByRole('link', { name: 'Edit' }).click()
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Other', exact: true }).click()
    await save(page).click()

    await expect(page.getByRole('link', { name: 'Edit' })).toBeVisible()
    await expect(
      documentDetails(page).getByText('Tenancy: Aino Koski'),
    ).toHaveCount(0)
  })

  test("A member can't edit a document", async ({ page, browser }) => {
    const { id, jussi } = await accepted(page, browser)
    const documentId = await addDocument(page, id, statement)
    await jussi.goto(`/properties/${id}/documents/${documentId}/edit`)

    await expect(jussi).toHaveURL(new RegExp(`/documents/${documentId}$`))
  })
})

test.describe('Deleting a document', () => {
  test('Deleting a document and its file', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    const id = await addDocument(page, flat, statement)
    const file = `/api/documents/${id}`
    expect((await page.request.get(file)).status()).toBe(200)
    await page.getByRole('button', { name: 'Delete document' }).click()
    await expect(
      page.getByRole('dialog').getByText(/Tilinpäätös 2025 is deleted/),
    ).toBeVisible()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete' })
      .click()

    await expect(page).toHaveURL(new RegExp(`/properties/${flat}/documents$`))
    await expect(page.getByText('Tilinpäätös 2025')).toHaveCount(0)
    expect((await page.request.get(file)).status()).toBe(404)
  })

  test('Cancelling keeps the document', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    const id = await addDocument(page, flat, statement)
    await page.getByRole('button', { name: 'Delete document' }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Cancel' })
      .click()

    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page).toHaveURL(new RegExp(`/documents/${id}$`))
    expect((await page.request.get(`/api/documents/${id}`)).status()).toBe(200)
  })
})

test.describe('The lease on the tenancy page', () => {
  test("The current tenancy's lease", async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await addTenant(page, flat, aino)
    await addDocument(page, flat, {
      file: pdfFile('vuokrasopimus_aino.pdf'),
      kind: 'Lease',
      name: 'Vuokrasopimus Aino K.',
      date: '12/02/2025',
    })
    await page.goto(`/properties/${flat}/tenancy`)
    await waitForHydration(page)
    const card = page.getByRole('region', { name: 'Lease', exact: true })
    await expect(card).toContainText('Vuokrasopimus Aino K.')
    await expect(card).toContainText('12/02/2025 · PDF')
    await card.getByRole('link', { name: /Vuokrasopimus Aino K\./ }).click()
    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/)
  })

  test('Adding the lease from the tenancy page', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await addTenant(page, flat, aino)
    const card = page.getByRole('region', { name: 'Lease', exact: true })
    await expect(card).toContainText("can be kept with the flat's documents")
    await card.getByRole('link', { name: 'Add the lease' }).click()
    await waitForHydration(page)
    await expect(
      page.getByRole('button', { name: 'Lease', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(
      page
        .getByRole('group', { name: 'Tenancy' })
        .getByRole('button', { name: /Aino Koski/ }),
    ).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${flat}/tenancy$`))
  })

  test("A member sees the lease but can't add one", async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await accepted(page, browser)
    await addTenant(page, id, aino)
    await addDocument(page, id, {
      file: pdfFile('vuokrasopimus_aino.pdf'),
      kind: 'Lease',
      name: 'Vuokrasopimus Aino K.',
    })
    await jussi.goto(`/properties/${id}/tenancy`)
    await waitForHydration(jussi)
    const card = jussi.getByRole('region', { name: 'Lease', exact: true })
    await expect(card).toContainText('Vuokrasopimus Aino K.')
    await expect(card.getByRole('link', { name: 'Add the lease' })).toHaveCount(
      0,
    )
  })

  test('The lease of an ended tenancy', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await addTenant(page, flat, {
      name: 'Pekka Virtanen',
      start: '01/06/2023',
      termEnd: '31/12/2024',
      rent: '850',
    })
    await waitForHydration(page)
    await page
      .getByRole('region', { name: 'Other tenancies' })
      .getByRole('link', { name: /Pekka Virtanen/ })
      .click()
    await expect(page).toHaveURL(/\/tenancy\/[^/]+$/)
    const own = page.url()
    await waitForHydration(page)
    const card = page.getByRole('region', { name: 'Lease', exact: true })
    await card.getByRole('link', { name: 'Add the lease' }).click()
    await waitForHydration(page)
    await expect(
      page
        .getByRole('group', { name: 'Tenancy' })
        .getByRole('button', { name: /Pekka Virtanen/ }),
    ).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(page).toHaveURL(own)
    await card.getByRole('link', { name: 'Add the lease' }).click()
    await waitForHydration(page)
    await fillDocument(page, {
      file: pdfFile('vuokrasopimus_pekka.pdf'),
      name: 'Vuokrasopimus Pekka V.',
    })
    await page
      .getByRole('button', { name: 'Save document', exact: true })
      .click()
    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/)
    await page.goto(own)
    await expect(card).toContainText('Vuokrasopimus Pekka V.')
  })
})

test.describe('A note on personal identity codes in documents', () => {
  const visibility =
    'Documents are visible to everyone with access to the flat. Store a document about a tenant only if you need it.'
  const warning = /usually contains the tenant's personal identity code/

  test('The general note on the add form', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await openAddDocument(page, flat)
    await page.getByRole('button', { name: 'Other', exact: true }).click()

    await expect(page.getByText(visibility)).toBeVisible()
    await expect(page.getByText(warning)).toBeHidden()
  })

  test('A lease warns about the personal identity code', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await openAddDocument(page, flat)
    await fillDocument(page, {
      file: pdfFile('vuokrasopimus.pdf'),
      kind: 'Lease',
      name: 'Vuokrasopimus',
    })

    await expect(
      page.getByRole('alert').filter({ hasText: warning }),
    ).toBeVisible()
    await save(page).click()
    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/)

    // The edit form warns the same way.
    await page.goto(`${page.url()}/edit`)
    await expect(page.getByText(warning)).toBeVisible()
  })
})

test.describe("A housing company paper's category", () => {
  test('The user chooses the category', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await addDocument(page, flat, {
      file: pdfFile('kevatkokous_2026.pdf'),
      kind: 'Housing company paper',
      category: 'Notice of general meeting',
      name: 'Kevätkokous 2026',
    })

    await expect(
      documentDetails(page).getByText('Notice of general meeting'),
    ).toBeVisible()
    await openDocuments(page, flat)
    await expect(
      page
        .getByRole('region', { name: 'Notices of general meetings' })
        .getByText('Kevätkokous 2026'),
    ).toBeVisible()
  })
})

test.describe('A document beside the documents on wide screens', () => {
  test("A document's details on a phone", async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await addDocument(page, flat, statement)

    await expect(documentDetails(page, 'Tilinpäätös 2025')).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Back to documents' }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Close' })).toHaveCount(0)
    await expect(page.getByRole('listitem')).toHaveCount(0)
    await expect(
      page.getByRole('heading', { name: 'Documents', exact: true }),
    ).toHaveCount(0)
  })
})

test.describe("A document's file on the page on wide screens", () => {
  test('A phone does not fetch the PDF', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    const id = await addDocument(page, flat, statement)
    const requested: string[] = []
    page.on('request', (request) => {
      requested.push(new URL(request.url()).pathname)
    })
    await openDocument(page, flat, id)

    await expect(page.getByRole('link', { name: 'Open PDF' })).toBeVisible()
    await expect(page.getByTitle(/^PDF file/)).toBeHidden()
    // Opening the file by hand comes after anything the page fetched itself.
    expect((await page.request.get(`/api/documents/${id}`)).status()).toBe(200)
    expect(requested).not.toContain(`/api/documents/${id}`)
  })
})

test.describe('Attaching the lease on the new tenant form', () => {
  test('Attaching the lease to a new tenant', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await addTenant(page, flat, {
      ...aino,
      lease: pdfFile('vuokrasopimus_aino.pdf'),
    })

    const card = page.getByRole('region', { name: 'Lease', exact: true })
    await expect(card).toContainText('Lease Aino Koski')
    await expect(card).toContainText('12/02/2025 · PDF')

    await openDocuments(page, flat)
    const group = page.getByRole('region', { name: 'Leases' })
    await expect(group.getByText('Lease Aino Koski')).toBeVisible()
  })

  test('A new tenant without a lease', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await addTenant(page, flat, aino)

    await expect(
      page.getByRole('heading', { name: 'Aino Koski' }),
    ).toBeVisible()
    await expect(
      page.getByRole('region', { name: 'Lease', exact: true }),
    ).toContainText("can be kept with the flat's documents")
    await openDocuments(page, flat)
    await expect(page.getByText('No documents yet')).toBeVisible()
  })

  test('The lease section warns about the personal identity code', async ({
    page,
  }) => {
    const flat = await ownerWithFlat(page)
    await page.goto(`/properties/${flat}/tenancy/new`)
    await waitForHydration(page)

    await expect(
      page.getByRole('heading', { name: 'Lease', exact: true }),
    ).toBeVisible()
    await expect(
      page
        .getByRole('alert')
        .filter({ hasText: /usually contains the tenant's personal identity/ }),
    ).toBeVisible()
  })

  test("A file that can't be used stops the save", async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await fillTenant(page, flat, {
      ...aino,
      lease: {
        name: 'sopimus.pdf',
        mimeType: 'text/plain',
        buffer: Buffer.from('tämä on tekstiä'),
      },
    })
    await page.getByRole('button', { name: 'Save tenant' }).click()

    await expect(page.getByText(/must be an image/)).toBeVisible()
    await expect(page).toHaveURL(/tenancy\/new$/)

    await page.goto(`/properties/${flat}/tenancy`)
    await waitForHydration(page)
    await expect(page.getByRole('heading', { name: 'Aino Koski' })).toBeHidden()
    await openDocuments(page, flat)
    await expect(page.getByText('No documents yet')).toBeVisible()
  })
})
