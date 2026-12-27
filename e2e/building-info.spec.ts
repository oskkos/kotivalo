import { expect, test } from '@playwright/test'
import {
  addContact,
  buildingCard,
  fillContact,
  openAddContact,
  openContact,
  openNotes,
  writeNotes,
} from './support/building-info'
import { openDetails } from './support/changes'
import { accepted, ownerWithFlat } from './support/sharing'
import { signIn, uniqueEmail, waitForHydration } from './support/sign-in'

// The browser's language is English, so the app is in English.

const talohuolto = {
  kind: 'Maintenance company',
  name: 'Tampereen Talohuolto',
  phone: '03 123 4567',
  onCall: '0400 123 456',
} as const

const isannointi = {
  kind: 'Property manager',
  name: 'Isännöinti Virtanen',
  email: 'maija@isannointi.example.fi',
  website: 'portaali.example.fi/asukas',
  faultReport: 'https://viat.example.fi/uusi',
} as const

test.describe('Adding a building contact', () => {
  test('Adding the maintenance company', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addContact(page, id, talohuolto)

    const card = buildingCard(page)
    await expect(card.getByText('Tampereen Talohuolto')).toBeVisible()
    await expect(card.getByText('0400 123 456')).toBeVisible()
    await expect(card.getByText('03 123 4567')).toBeVisible()
  })

  test('The form shows the fields of the kind', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await openAddContact(page, id)
    const onCall = page.getByRole('textbox', { name: 'On-call number' })
    const fault = page.getByRole('textbox', {
      name: 'Link to the fault report form',
    })

    await page.getByRole('button', { name: 'Maintenance company' }).click()
    await expect(onCall).toBeVisible()
    await expect(fault).toBeVisible()
    await page.getByRole('button', { name: 'Property manager' }).click()
    await expect(onCall).toBeHidden()
    await expect(fault).toBeVisible()
    await page.getByRole('button', { name: 'Other' }).click()
    await expect(onCall).toBeHidden()
    await expect(fault).toBeHidden()
  })

  test('A contact without a way to reach it is not saved', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await openAddContact(page, id)
    await fillContact(page, {
      kind: 'Property manager',
      name: 'Maija Virtanen',
    })
    await page.getByRole('button', { name: 'Save contact' }).click()

    await expect(
      page.getByText('Enter a phone number, an email address or a link.'),
    ).toBeVisible()
    await expect(page).toHaveURL(/building\/contacts\/new$/)
  })

  test('A phone number with text is not saved', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await openAddContact(page, id)
    await fillContact(page, { ...talohuolto, phone: '0400 123 456 iltaisin' })
    await page.getByRole('button', { name: 'Save contact' }).click()

    await expect(page.getByText(/Check the phone number/)).toBeVisible()
    await expect(page).toHaveURL(/building\/contacts\/new$/)
  })

  test('A link without https', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addContact(page, id, isannointi)
    await expect(
      buildingCard(page).getByRole('link', { name: /portaali\.example\.fi/ }),
    ).toHaveAttribute('href', 'https://portaali.example.fi/asukas')
  })

  test('A link that is not a web address is not saved', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await openAddContact(page, id)
    await fillContact(page, { ...isannointi, website: 'javascript:alert(1)' })
    await page.getByRole('button', { name: 'Save contact' }).click()

    await expect(page.getByText(/Check the web address/)).toBeVisible()
    await expect(page).toHaveURL(/building\/contacts\/new$/)
  })
})

test.describe('Changing and removing a building contact', () => {
  test('Changing the on-call number', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addContact(page, id, talohuolto)
    await openContact(page, 'Tampereen Talohuolto')
    await page
      .getByRole('textbox', { name: 'On-call number' })
      .fill('0400 654 321')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}$`))

    await expect(buildingCard(page).getByText('0400 654 321')).toBeVisible()
    await expect(buildingCard(page).getByText('0400 123 456')).toBeHidden()
  })

  test('Removing a contact', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addContact(page, id, talohuolto)
    await openContact(page, 'Tampereen Talohuolto')
    await page.getByRole('button', { name: 'Delete contact' }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete' })
      .click()

    await expect(page).toHaveURL(new RegExp(`/properties/${id}$`))
    await expect(
      buildingCard(page).getByText('Tampereen Talohuolto'),
    ).toBeHidden()
  })

  test('Not confirming keeps the contact', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addContact(page, id, talohuolto)
    await openContact(page, 'Tampereen Talohuolto')
    await page.getByRole('button', { name: 'Delete contact' }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Cancel' })
      .click()

    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(page).toHaveURL(/building\/contacts\/[\w-]+$/)
    await openDetails(page, id)
    await expect(
      buildingCard(page).getByText('Tampereen Talohuolto'),
    ).toBeVisible()
  })
})

test.describe('Notes about the building', () => {
  test('Writing notes', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await openDetails(page, id)
    await writeNotes(page, id, {
      Sauna: 'Vuoro lauantaisin klo 18',
      Parking: 'Paikka 14, avain huoltoyhtiöltä',
    })

    const card = buildingCard(page)
    await expect(card.getByText('Vuoro lauantaisin klo 18')).toBeVisible()
    await expect(
      card.getByText('Paikka 14, avain huoltoyhtiöltä'),
    ).toBeVisible()
    await expect(card.getByText('Laundry room')).toBeHidden()
    await expect(card.getByText('Waste')).toBeHidden()
  })

  test('Clearing a note', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await openDetails(page, id)
    await writeNotes(page, id, { Sauna: 'Lauantaisin', Parking: 'Paikka 14' })
    await writeNotes(page, id, { Sauna: '' })

    await expect(buildingCard(page).getByText('Paikka 14')).toBeVisible()
    await expect(buildingCard(page).getByText('Lauantaisin')).toBeHidden()
  })

  test('A note that is too long is not saved', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await openDetails(page, id)
    await openNotes(page)
    await page.getByRole('textbox', { name: 'Waste' }).fill('x'.repeat(501))
    await page.getByRole('button', { name: 'Save notes' }).click()

    await expect(page.getByText(/The text is too long/)).toBeVisible()
    await expect(page).toHaveURL(/building\/notes$/)
  })

  test('The form warns about door codes', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await openDetails(page, id)
    await openNotes(page)
    await expect(
      page.getByText(
        "Everyone with access to the flat sees the notes. Don't write door codes in them.",
      ),
    ).toBeVisible()
  })
})

test.describe('The building info on the flat details page', () => {
  test('Calling the on-call number', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addContact(page, id, talohuolto)

    const card = buildingCard(page)
    await expect(
      card.getByRole('link', { name: '0400 123 456' }),
    ).toHaveAttribute('href', 'tel:0400123456')
    await expect(
      card.getByRole('link', { name: '03 123 4567' }),
    ).toHaveAttribute('href', 'tel:031234567')
    await expect(card.getByText('On call')).toBeVisible()
  })

  test('The links of a property manager', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addContact(page, id, isannointi)

    const card = buildingCard(page)
    await expect(
      card.getByRole('link', { name: 'maija@isannointi.example.fi' }),
    ).toHaveAttribute('href', 'mailto:maija@isannointi.example.fi')
    for (const [name, href] of [
      ['Website portaali.example.fi', 'https://portaali.example.fi/asukas'],
      ['Fault report viat.example.fi', 'https://viat.example.fi/uusi'],
    ] as const) {
      const link = card.getByRole('link', { name })
      await expect(link).toHaveAttribute('href', href)
      await expect(link).toHaveAttribute('target', '_blank')
    }
  })

  test('The order of the contacts', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addContact(page, id, {
      kind: 'Other',
      name: 'Lukkoapu',
      phone: '112',
    })
    await addContact(page, id, isannointi)
    await addContact(page, id, talohuolto)

    const names = buildingCard(page).getByRole('listitem').locator('p').first()
    await expect(names).toHaveText('Tampereen Talohuolto')
    await expect(buildingCard(page).getByRole('listitem')).toHaveText([
      /^Tampereen Talohuolto/,
      /^Isännöinti Virtanen/,
      /^Lukkoapu/,
    ])
  })

  test('A flat without building info', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await openDetails(page, id)

    const card = buildingCard(page)
    await expect(card.getByText(/on-call number/)).toBeVisible()
    await expect(card.getByRole('link', { name: 'Add contact' })).toBeVisible()
    await expect(card.getByRole('link', { name: 'Add notes' })).toBeVisible()
  })
})

test.describe('Who may see and change the building info', () => {
  test('A member changes the building info', async ({ page, browser }) => {
    const { id, jussi } = await accepted(page, browser)
    await addContact(jussi, id, {
      kind: 'Property manager',
      name: 'Isännöinti Virtanen',
      phone: '03 765 4321',
    })

    await openDetails(page, id)
    await expect(
      buildingCard(page).getByText('Isännöinti Virtanen'),
    ).toBeVisible()
  })

  test("Another user can't reach the building info", async ({
    page,
    browser,
  }) => {
    const id = await ownerWithFlat(page)
    await addContact(page, id, talohuolto)

    const pekka = await browser.newPage()
    await signIn(pekka, uniqueEmail('pekka'), 'Pekka')
    for (const path of [
      `/properties/${id}/building/contacts/new`,
      `/properties/${id}/building/notes`,
    ]) {
      await pekka.goto(path)
      await waitForHydration(pekka)
      await expect(
        pekka.getByRole('heading', { name: 'Flat not found' }),
      ).toBeVisible()
    }
  })
})
