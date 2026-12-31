// Kotivalo Plus and the free tier (openspec: plus). Plus comes from the test
// hook (`setPlus`); a new account is on the free tier.
import { expect, test, type Page } from '@playwright/test'
import { checkAccessibility } from './support/axe'
import { addDocument, openDocuments, pdfFile } from './support/documents'
import { addFlat, archiveFlat, card, flatId, kuusikuja } from './support/flats'
import { setPlus, setPlusOf } from './support/plus'
import { accepted, coOwned, grantRecording } from './support/sharing'
import { signIn, uniqueEmail, waitForHydration } from './support/sign-in'
import { addTenant, aino } from './support/tenancies'
import { currentTenancyId } from './support/rent-payments'
import { logEntry, pdfReceipt } from './support/transactions'

const koivupolku = {
  ...kuusikuja,
  streetAddress: 'Koivupolku 7 A 4',
  ownedSince: '12/06/2022',
}
const rantatie = {
  ...kuusikuja,
  streetAddress: 'Rantatie 12 C 30',
  ownedSince: '12/06/2022',
}

test.describe("The free tier's flat limit", () => {
  test('The new flat page explains the limit', async ({ page }, testInfo) => {
    await signIn(page, uniqueEmail('ilmainen'), 'Annika')
    await addFlat(page, koivupolku)

    await page.goto('/properties/new')
    await waitForHydration(page)

    await expect(
      page.getByRole('heading', { name: 'The free version covers one flat' }),
    ).toBeVisible()
    await expect(
      page.getByText('Kotivalo Plus has no limit on flats.'),
    ).toBeVisible()
    await expect(page.getByRole('textbox')).toHaveCount(0)
    await checkAccessibility(page, testInfo, 'free tier notice')

    await page.getByRole('link', { name: 'Back to flats' }).click()
    await expect(page).toHaveURL(/\/$/)
  })
})

test.describe('Restoring an archived flat', () => {
  test("Restoring over the free tier's limit is refused", async ({
    page,
  }, testInfo) => {
    await signIn(page, uniqueEmail('palautus'), 'Annika')
    await addFlat(page, rantatie)
    const id = await flatId(page, rantatie.streetAddress)
    await archiveFlat(page, id)
    await addFlat(page, koivupolku)
    await page.goto(`/properties/${id}`)
    await waitForHydration(page)

    await page.getByRole('button', { name: 'Restore to your list' }).click()

    const alert = page.getByRole('alert')
    await expect(alert).toContainText('The free version covers one flat')
    await expect(
      page.getByRole('button', { name: 'Restore to your list' }),
    ).toBeVisible()
    await checkAccessibility(page, testInfo, 'restore refused')
  })
})

const flatsOf = async (page: Page) => {
  await page.goto('/')
  await waitForHydration(page)
}

/**
 * Annika adds Koivupolku, Kuusikuja and Rantatie while she has Plus, and her
 * Plus ends: she has to choose. Returns the flats' ids by address.
 */
async function threeFlatsAfterPlus(page: Page) {
  const email = uniqueEmail('kolme')
  await signIn(page, email, 'Annika')
  await setPlus(page.request, email)
  for (const flat of [koivupolku, kuusikuja, rantatie]) {
    await addFlat(page, flat)
  }
  const ids = {
    koivupolku: await flatId(page, koivupolku.streetAddress),
    kuusikuja: await flatId(page, kuusikuja.streetAddress),
    rantatie: await flatId(page, rantatie.streetAddress),
  }
  await setPlus(page.request, email, false)
  await flatsOf(page)
  return ids
}

const chooseCard = (page: Page) =>
  page.getByRole('region', { name: 'Choose your active flat' })

async function chooseFromList(page: Page, streetAddress: string) {
  await chooseCard(page).getByRole('button', { name: 'Choose a flat' }).click()
  const dialog = page.getByRole('dialog', { name: 'Choose your active flat' })
  await dialog.getByRole('radio', { name: streetAddress }).check()
  await dialog.getByRole('button', { name: 'Confirm the choice' }).click()
  await expect(page.getByRole('status')).toHaveText(
    `${streetAddress} is now your active flat`,
  )
}

const readOnlyChip = (page: Page, streetAddress: string) =>
  card(page, streetAddress).getByText('Read-only', { exact: true })

test.describe('Flats covered by Plus', () => {
  test("A co-owner's Plus covers the flat", async ({ page, browser }) => {
    const { id, jussi } = await coOwned(page, browser)
    await setPlusOf(page)
    await addFlat(jussi, rantatie)
    const rantatieId = await flatId(jussi, rantatie.streetAddress)

    await flatsOf(jussi)
    await expect(
      card(jussi, kuusikuja.streetAddress).getByText('Plus', { exact: true }),
    ).toBeVisible()
    await expect(jussi.getByText('Read-only', { exact: true })).toHaveCount(0)
    for (const flat of [id, rantatieId]) {
      await logEntry(jussi, flat, {
        category: 'Annual repair',
        amount: '145,50',
        date: '12/11/2026',
      })
    }
  })
})

test.describe('Choosing the active flat', () => {
  test('Choosing the flat that stays active', async ({ page }, testInfo) => {
    await threeFlatsAfterPlus(page)
    await expect(chooseCard(page)).toBeVisible()
    await checkAccessibility(page, testInfo, 'choice card')

    await chooseCard(page)
      .getByRole('button', { name: 'Choose a flat' })
      .click()
    await checkAccessibility(page, testInfo, 'choice dialog')
    await page.keyboard.press('Escape')
    await chooseFromList(page, kuusikuja.streetAddress)

    await expect(page).toHaveURL(/\/$/)
    await expect(chooseCard(page)).toHaveCount(0)
    await expect(readOnlyChip(page, kuusikuja.streetAddress)).toHaveCount(0)
    await expect(readOnlyChip(page, koivupolku.streetAddress)).toBeVisible()
    await expect(readOnlyChip(page, rantatie.streetAddress)).toBeVisible()
  })

  test('Choosing from the details page', async ({ page }) => {
    const ids = await threeFlatsAfterPlus(page)
    await page.goto(`/properties/${ids.rantatie}`)
    await waitForHydration(page)

    await page
      .getByRole('region', { name: 'Read-only' })
      .getByRole('button', { name: 'Make it active' })
      .click()

    await expect(
      page
        .getByRole('dialog', { name: 'Choose your active flat' })
        .getByRole('radio', { name: rantatie.streetAddress }),
    ).toBeChecked()
  })

  test('Cancelling the choice changes nothing', async ({ page }) => {
    await threeFlatsAfterPlus(page)
    await chooseCard(page)
      .getByRole('button', { name: 'Choose a flat' })
      .click()
    const dialog = page.getByRole('dialog', { name: 'Choose your active flat' })
    await dialog.getByRole('radio', { name: kuusikuja.streetAddress }).check()

    await dialog.getByRole('button', { name: 'Cancel' }).click()

    await expect(dialog).toBeHidden()
    await flatsOf(page)
    await expect(chooseCard(page)).toBeVisible()
    for (const flat of [koivupolku, kuusikuja, rantatie]) {
      await expect(readOnlyChip(page, flat.streetAddress)).toBeVisible()
    }
  })

  test("The choice can't be changed", async ({ page }) => {
    const ids = await threeFlatsAfterPlus(page)
    await chooseFromList(page, kuusikuja.streetAddress)

    await page.goto(`/properties/${ids.koivupolku}`)
    await waitForHydration(page)

    await expect(page.getByRole('region', { name: 'Read-only' })).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Make it active' }),
    ).toHaveCount(0)
  })

  test('Archiving the active flat opens the choice again', async ({ page }) => {
    const ids = await threeFlatsAfterPlus(page)
    await chooseFromList(page, kuusikuja.streetAddress)

    await archiveFlat(page, ids.kuusikuja)

    await expect(chooseCard(page)).toBeVisible()
    await chooseCard(page)
      .getByRole('button', { name: 'Choose a flat' })
      .click()
    const dialog = page.getByRole('dialog', { name: 'Choose your active flat' })
    await expect(dialog.getByRole('radio')).toHaveCount(2)
    for (const flat of [koivupolku, rantatie]) {
      await expect(
        dialog.getByRole('radio', { name: flat.streetAddress }),
      ).toBeVisible()
    }
  })
})

test.describe('Read-only and covered flats in the app', () => {
  test("A read-only flat's card is marked", async ({ page }) => {
    await threeFlatsAfterPlus(page)
    await chooseFromList(page, kuusikuja.streetAddress)

    await expect(readOnlyChip(page, koivupolku.streetAddress)).toBeVisible()
    await expect(readOnlyChip(page, kuusikuja.streetAddress)).toHaveCount(0)
  })

  test("A covered flat's card shows Plus", async ({ page, browser }) => {
    const { jussi } = await coOwned(page, browser)
    await setPlusOf(page)

    await flatsOf(jussi)
    await expect(
      card(jussi, kuusikuja.streetAddress).getByText('Plus', { exact: true }),
    ).toBeVisible()
    await flatsOf(page)
    await expect(page.getByText('Plus', { exact: true })).toHaveCount(0)
  })

  test("A member's flat without the right is marked read-only", async ({
    page,
    browser,
  }) => {
    const { jussi } = await accepted(page, browser, { plus: true })

    await flatsOf(jussi)
    await expect(readOnlyChip(jussi, kuusikuja.streetAddress)).toBeVisible()
    await expect(
      card(jussi, kuusikuja.streetAddress).getByText('Plus', { exact: true }),
    ).toHaveCount(0)
  })

  test('A member with the right sees no read-only chip', async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await accepted(page, browser)
    await grantRecording(page, id)

    await flatsOf(jussi)
    await expect(card(jussi, kuusikuja.streetAddress)).toBeVisible()
    await expect(readOnlyChip(jussi, kuusikuja.streetAddress)).toHaveCount(0)
  })

  test("The band when the owners can't record", async ({ page, browser }) => {
    // With Plus Annika adds a second flat; when Plus ends she has to choose,
    // so Kuusikuja is read-only for her.
    const { id, jussi } = await accepted(page, browser, { plus: true })
    await addFlat(page, koivupolku)
    await grantRecording(page, id)
    await setPlusOf(page, false)

    await jussi.goto(`/properties/${id}`)
    const band = jussi.getByRole('region', { name: 'Read-only' })
    await expect(band).toContainText('read-only for its owners')
    await expect(jussi.getByRole('link', { name: 'Add document' })).toHaveCount(
      0,
    )
  })

  test('The band for a member without recording rights', async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await accepted(page, browser, { plus: true })

    await jussi.goto(`/properties/${id}`)
    const band = jussi.getByRole('region', { name: 'Read-only' })
    await expect(band).toContainText('An owner can give you recording rights')
    await expect(
      jussi.getByRole('button', { name: 'Mark as paid' }),
    ).toHaveCount(0)
  })

  test('The details page of a read-only flat', async ({ page }, testInfo) => {
    const email = uniqueEmail('luku')
    await signIn(page, email, 'Annika')
    await setPlus(page.request, email)
    await addFlat(page, koivupolku)
    await addFlat(page, kuusikuja)
    const id = await flatId(page, koivupolku.streetAddress)
    await addTenant(page, id, aino)
    await setPlus(page.request, email, false)
    await flatsOf(page)
    await chooseFromList(page, kuusikuja.streetAddress)

    await page.goto(`/properties/${id}`)
    await waitForHydration(page)

    const main = page.getByRole('main')
    await expect(main.getByRole('region').first()).toHaveAccessibleName(
      'Read-only',
    )
    await expect(
      page.getByRole('button', { name: 'Mark as paid' }),
    ).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Add document' })).toHaveCount(
      0,
    )
    await checkAccessibility(page, testInfo, 'read-only band')
    await page.getByRole('button', { name: 'More actions' }).click()
    const menu = page.getByRole('menu')
    await expect(
      menu.getByRole('menuitem', { name: 'End tenancy' }),
    ).toHaveCount(0)
    await expect(
      menu.getByRole('menuitem', { name: 'Add tenant' }),
    ).toHaveCount(0)
    for (const name of [
      'Edit flat',
      'Ownership and sharing',
      'Archive flat',
      'Delete flat',
    ]) {
      await expect(menu.getByRole('menuitem', { name })).toBeVisible()
    }
  })

  test('A co-owner who can record sees the actions', async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await coOwned(page, browser)
    await addTenant(page, id, aino)
    // Annika's Plus covered Kuusikuja while she added a second flat; when it
    // ends she has to choose, and Kuusikuja is read-only for her only.
    await setPlusOf(page)
    await addFlat(page, koivupolku)
    await setPlusOf(page, false)

    await jussi.goto(`/properties/${id}`)
    await waitForHydration(jussi)

    await expect(jussi.getByRole('region', { name: 'Read-only' })).toHaveCount(
      0,
    )
    await expect(
      jussi.getByRole('button', { name: 'Mark as paid' }),
    ).toBeVisible()
    await page.goto(`/properties/${id}`)
    await waitForHydration(page)
    await expect(page.getByRole('region', { name: 'Read-only' })).toBeVisible()
  })

  test('The entries page of a read-only flat', async ({ page }) => {
    const id = await readOnlyKoivupolku(page)

    await page.goto(`/properties/${id}/transactions?year=2026`)
    await waitForHydration(page)

    await expect(
      page.getByRole('listitem').filter({ hasText: 'Annual repair' }),
    ).toBeVisible()
    await expect(page.getByText(readOnlyLine)).toBeVisible()
    await expect(page.getByRole('link', { name: 'New entry' })).toHaveCount(0)
  })

  test('the Tenancy page of a read-only flat', async ({ page }) => {
    const { id } = await readOnlyWithTenancy(page)

    await openPage(page, `/properties/${id}/tenancy`)

    await expect(page.getByText('Aino Koski').first()).toBeVisible()
    await expect(page.getByText(readOnlyLine)).toBeVisible()
    await expect(page.getByRole('link', { name: 'Add a fee' })).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: 'Change the number of occupants' }),
    ).toHaveCount(0)
    await expect(
      page.getByRole('link', { name: 'Edit the tenancy' }),
    ).toHaveCount(0)
  })

  test('the rent month page of a read-only flat', async ({ page }) => {
    const { id, tenancyId } = await readOnlyWithTenancy(page)
    const month = new Date().toISOString().slice(0, 7)

    await openPage(page, `/properties/${id}/rent/${tenancyId}/${month}`)

    await expect(page.getByText(readOnlyLine)).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'One-off rent for this month' }),
    ).toHaveCount(0)
  })

  test('the charge amounts page of a read-only flat', async ({ page }) => {
    const { id } = await readOnlyWithTenancy(page)

    await openPage(page, `/properties/${id}/amounts`)

    await expect(page.getByRole('link', { name: 'Set' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Change' })).toHaveCount(0)
  })

  test('the usage charges page of a read-only flat', async ({ page }) => {
    const { id } = await readOnlyWithTenancy(page)

    await openPage(page, `/properties/${id}/usage-charges`)

    await expect(page.getByText(readOnlyLine)).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Add a usage charge' }),
    ).toHaveCount(0)
  })

  test('a recording form of a read-only flat sends the owner back', async ({
    page,
  }) => {
    const { id, tenancyId } = await readOnlyWithTenancy(page)

    await page.goto(`/properties/${id}/tenancy/${tenancyId}/rent`)

    await expect(page).not.toHaveURL(/\/rent$/)
  })
})

/**
 * Annika adds Koivupolku and Kuusikuja with Plus, with an entry and a
 * document on Koivupolku, then her Plus ends and she chooses Kuusikuja:
 * Koivupolku is read-only for her.
 */
async function readOnlyKoivupolku(page: Page) {
  const email = uniqueEmail('lukija')
  await signIn(page, email, 'Annika')
  await setPlus(page.request, email)
  await addFlat(page, koivupolku)
  await addFlat(page, kuusikuja)
  const id = await flatId(page, koivupolku.streetAddress)
  await logEntry(page, id, {
    category: 'Annual repair',
    amount: '145,50',
    date: '12/11/2026',
  })
  await addDocument(page, id, {
    file: pdfFile('tilinpaatos_2025.pdf'),
    kind: 'Housing company paper',
    category: 'Financial statement',
    name: 'Tilinpäätös 2025',
    date: '28/04/2026',
  })
  await setPlus(page.request, email, false)
  await flatsOf(page)
  await chooseFromList(page, kuusikuja.streetAddress)
  return id
}

/**
 * Koivupolku with Aino's tenancy, added with Plus, read-only for Annika once
 * her Plus ends and she chooses Kuusikuja. Returns the flat and tenancy ids.
 */
async function readOnlyWithTenancy(page: Page) {
  const email = uniqueEmail('vuokra')
  await signIn(page, email, 'Annika')
  await setPlus(page.request, email)
  await addFlat(page, koivupolku)
  await addFlat(page, kuusikuja)
  const id = await flatId(page, koivupolku.streetAddress)
  await addTenant(page, id, aino)
  const tenancyId = await currentTenancyId(page, id)
  await setPlus(page.request, email, false)
  await flatsOf(page)
  await chooseFromList(page, kuusikuja.streetAddress)
  return { id, tenancyId }
}

async function openPage(page: Page, path: string) {
  await page.goto(path)
  await waitForHydration(page)
}

const readOnlyLine =
  "The flat is read-only, so you can't add to or change its data."

test.describe('The documents page', () => {
  test("An owner of a read-only flat can't add", async ({ page }) => {
    const id = await readOnlyKoivupolku(page)

    await openDocuments(page, id)

    await expect(page.getByText('Tilinpäätös 2025')).toBeVisible()
    await expect(page.getByText(readOnlyLine)).toBeVisible()
    await expect(page.getByRole('link', { name: 'Add document' })).toHaveCount(
      0,
    )
  })
})

test.describe('What a read-only flat allows', () => {
  test("A read-only flat's data stays readable", async ({ page }) => {
    const id = await readOnlyKoivupolku(page)

    await openDocuments(page, id)
    await page.getByText('Tilinpäätös 2025').click()
    await expect(page.getByText('Download', { exact: true })).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Delete document' }),
    ).toHaveCount(0)
    await page.goto(`/properties/${id}/edit`)
    await waitForHydration(page)
    await expect(page.getByRole('button', { name: 'Save flat' })).toBeVisible()
  })
})

test.describe('New entry from the bottom bar', () => {
  test('A read-only flat is not offered', async ({ page }) => {
    await readOnlyKoivupolku(page)

    await page.goto('/transactions/new')
    await waitForHydration(page)

    await expect(page.getByRole('button', { name: /^Flat/ })).toContainText(
      kuusikuja.streetAddress,
    )
    await expect(page.getByText(koivupolku.streetAddress)).toHaveCount(0)
  })

  test('Every owned flat is read-only', async ({ page }) => {
    await threeFlatsAfterPlus(page)

    await page.goto('/transactions/new')
    await waitForHydration(page)

    await expect(
      page.getByRole('heading', { name: 'Your flats are read-only' }),
    ).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Amount' })).toHaveCount(0)
    await page.getByRole('link', { name: 'Back to flats' }).click()
    await expect(chooseCard(page)).toBeVisible()
  })

  test('A member whose flat is read-only for its owners is told why', async ({
    page,
    browser,
  }) => {
    // With Plus Annika adds a second flat; when Plus ends she has to choose,
    // so Kuusikuja is read-only for her, and Jussi has the right on it.
    const { id, jussi } = await accepted(page, browser, { plus: true })
    await addFlat(page, koivupolku)
    await grantRecording(page, id)
    await setPlusOf(page, false)

    await jussi.goto('/transactions/new')
    await waitForHydration(jussi)

    await expect(
      jussi.getByRole('heading', { name: 'Read-only' }),
    ).toBeVisible()
    await expect(
      jussi.getByText(
        'The flat is read-only for its owners in the free version',
      ),
    ).toBeVisible()
    await expect(jussi.getByRole('textbox', { name: 'Amount' })).toHaveCount(0)
  })
})

const plusCard = (page: Page, name: string) =>
  page.getByRole('region', { name })

test.describe('The Kotivalo Plus card on the account page', () => {
  test('A free user sees the free tier and their use', async ({
    page,
  }, testInfo) => {
    await signIn(page, uniqueEmail('kortti'), 'Annika')
    await addFlat(page, koivupolku)
    const id = await flatId(page, koivupolku.streetAddress)
    await logEntry(page, id, {
      category: 'Annual repair',
      amount: '145,50',
      date: '12/11/2026',
      receipt: pdfReceipt(),
    })

    await openPage(page, '/account')

    const card = plusCard(page, 'Free version')
    await expect(card).toContainText('One flat and 100 MB of storage')
    await expect(card).toContainText('Flats 1 of 1')
    await expect(card).toContainText(/Storage used \d+ kB of 100 MB/)
    await expect(card).toContainText(
      "reminders by email and as notifications, the change history, the statistics, receipt and charge invoice reading, rent invoices, tax questions and notifications of others' changes",
    )
    await checkAccessibility(page, testInfo, 'Plus card, free')
  })

  test('A Plus user sees Plus', async ({ page }) => {
    const email = uniqueEmail('plus')
    await signIn(page, email, 'Annika')
    await setPlus(page.request, email)

    await openPage(page, '/account')

    const card = plusCard(page, 'Kotivalo Plus')
    await expect(card).toContainText(
      "No limit on flats, 5 GB of storage, reminders by email and as notifications, the change history, the statistics, receipt and charge invoice reading, rent invoices, tax questions and notifications of others' changes",
    )
    await expect(card).toContainText('of 5 GB')
    await expect(card).not.toContainText('Flats')
  })

  test('Being over the limit shows on the card', async ({ page }) => {
    await threeFlatsAfterPlus(page)

    await openPage(page, '/account')

    await expect(plusCard(page, 'Free version')).toContainText('Flats 3 of 1')
  })
})

// The mark is an SVG with the logo's 64-unit box; a line's mark is the span
// before its text.
const MARK = 'svg[viewBox="0 0 64 64"]'
const markBefore = (page: Page, text: string | RegExp) =>
  page.getByText(text).locator('xpath=preceding-sibling::*[1]').locator(MARK)

test.describe('The Plus mark in the app', () => {
  test('The Plus card marks Plus', async ({ page }) => {
    const email = uniqueEmail('merkki')
    await signIn(page, email, 'Annika')
    await setPlus(page.request, email)

    await openPage(page, '/account')

    await expect(
      plusCard(page, 'Kotivalo Plus').getByRole('img', {
        name: 'Kotivalo Plus',
      }),
    ).toBeVisible()
  })

  test("The free tier's card marks what Plus includes", async ({ page }) => {
    await signIn(page, uniqueEmail('merkki'), 'Annika')

    await openPage(page, '/account')

    await expect(
      markBefore(page, /Kotivalo Plus has no limit on flats/),
    ).toBeVisible()
  })

  test("The receipt card's Plus line is marked", async ({ page }) => {
    await signIn(page, uniqueEmail('merkki'), 'Annika')
    await addFlat(page, { ...kuusikuja, ownedSince: '12/06/2022' })
    const id = await flatId(page, kuusikuja.streetAddress)

    await openPage(page, `/transactions/new?propertyId=${id}`)

    await expect(
      markBefore(
        page,
        'Kotivalo Plus fills in the amount, date and category from the receipt.',
      ),
    ).toBeVisible()
  })

  test('The reminders note is marked', async ({ page }) => {
    await signIn(page, uniqueEmail('merkki'), 'Annika')
    await addFlat(page, koivupolku)

    await openPage(page, '/account')

    await expect(
      markBefore(
        page,
        /Reminders and change notifications come with Kotivalo Plus/,
      ),
    ).toBeVisible()
  })

  test('The change history card is marked', async ({ page }) => {
    await signIn(page, uniqueEmail('merkki'), 'Pekka')
    await addFlat(page, { ...kuusikuja, ownedSince: '12/06/2022' })
    const id = await flatId(page, kuusikuja.streetAddress)

    await openPage(page, `/properties/${id}`)

    await expect(
      markBefore(
        page,
        /The change history comes with Kotivalo Plus when an owner/,
      ),
    ).toBeVisible()
  })

  test('The rent invoice card is marked', async ({ page }) => {
    await signIn(page, uniqueEmail('merkki'), 'Pekka')
    await addFlat(page, { ...kuusikuja, ownedSince: '12/06/2022' })
    const id = await flatId(page, kuusikuja.streetAddress)
    await addTenant(page, id, { ...aino, name: 'Liisa Niemi' })

    await openPage(page, `/properties/${id}/tenancy`)

    await expect(
      markBefore(
        page,
        'The reference number and the rent invoice come with Kotivalo Plus.',
      ),
    ).toBeVisible()
  })

  test('The statistics introduction is marked', async ({ page }) => {
    await signIn(page, uniqueEmail('merkki'), 'Annika')
    await addFlat(page, koivupolku)

    await openPage(page, '/statistics')

    await expect(
      markBefore(page, 'The statistics come with Kotivalo Plus.'),
    ).toBeVisible()
  })

  test("The tax help's Plus line is marked", async ({ page }) => {
    await signIn(page, uniqueEmail('merkki'), 'Annika')

    await openPage(page, '/year-summary/ask')

    await expect(
      markBefore(
        page,
        'Asking your own questions comes with Kotivalo Plus. The ready questions are open to everyone.',
      ),
    ).toBeVisible()
  })

  test('The new flat page at the limit is marked', async ({ page }) => {
    await signIn(page, uniqueEmail('merkki'), 'Annika')
    await addFlat(page, koivupolku)

    await openPage(page, '/properties/new')

    await expect(
      markBefore(page, 'Kotivalo Plus has no limit on flats.'),
    ).toBeVisible()
  })

  test('The read-only band is marked', async ({ page }) => {
    const id = await readOnlyKoivupolku(page)

    await openPage(page, `/properties/${id}`)

    await expect(
      page
        .getByRole('region', { name: 'Read-only' })
        .getByText('Kotivalo Plus has no limit on flats.')
        .locator('xpath=preceding-sibling::*[1]')
        .locator(MARK),
    ).toBeVisible()
  })

  test("A covered flat's chip carries the mark", async ({ page, browser }) => {
    const { jussi } = await coOwned(page, browser)
    await setPlusOf(page)

    await flatsOf(jussi)

    const chip = card(jussi, kuusikuja.streetAddress).getByText('Plus', {
      exact: true,
    })
    await expect(chip.locator(MARK)).toBeVisible()
    await expect(chip.getByRole('img')).toHaveCount(0)
  })

  test('A refused restore is marked', async ({ page }) => {
    await signIn(page, uniqueEmail('merkki'), 'Annika')
    await addFlat(page, rantatie)
    const id = await flatId(page, rantatie.streetAddress)
    await archiveFlat(page, id)
    await addFlat(page, koivupolku)
    await openPage(page, `/properties/${id}`)

    await page.getByRole('button', { name: 'Restore to your list' }).click()

    await expect(
      page
        .getByRole('alert')
        .getByText('Kotivalo Plus has no limit on flats.')
        .locator('xpath=preceding-sibling::*[1]')
        .locator(MARK),
    ).toBeVisible()
  })

  test('The mark is named where it stands alone', async ({ page }) => {
    const email = uniqueEmail('merkki')
    await signIn(page, email, 'Annika')
    await setPlus(page.request, email)
    await page.goto('/account')
    await waitForHydration(page)
    await page
      .getByRole('group', { name: 'Language' })
      .getByRole('button', { name: 'Svenska' })
      .click()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Konto' }),
    ).toBeVisible()
    await waitForHydration(page)

    await expect(
      page.getByRole('region', { name: 'Kotivalo Plus' }).getByRole('img', {
        name: 'Kotivalo Plus',
      }),
    ).toBeVisible()
  })
})
