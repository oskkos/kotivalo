// A flat's building info from Playwright (openspec: building-info). The app is
// in English (the browser's language).
import type { Locator, Page } from '@playwright/test'
import { expect } from '@playwright/test'
import { waitForHydration } from './sign-in'

export interface Contact {
  kind: 'Maintenance company' | 'Property manager' | 'Other'
  name?: string
  phone?: string
  onCall?: string
  email?: string
  website?: string
  faultReport?: string
}

/** The details page's section *Talon tiedot*. */
export const buildingCard = (page: Page): Locator =>
  page.getByRole('region', { name: 'Building info' })

/** Opens the form of a new contact. */
export async function openAddContact(page: Page, flatId: string) {
  await page.goto(`/properties/${flatId}/building/contacts/new`)
  await waitForHydration(page)
}

/** Fills in the contact form without saving it. */
export async function fillContact(page: Page, contact: Contact) {
  await page.getByRole('button', { name: contact.kind, exact: true }).click()
  const fields: [string, string | undefined][] = [
    ['Name', contact.name],
    ['Phone number', contact.phone],
    ['On-call number', contact.onCall],
    ['Email address', contact.email],
    ['Website or portal', contact.website],
    ['Link to the fault report form', contact.faultReport],
  ]
  for (const [label, value] of fields) {
    if (value !== undefined) {
      await page.getByRole('textbox', { name: label }).fill(value)
    }
  }
}

/** Adds a contact through the form and lands on the details page. */
export async function addContact(page: Page, flatId: string, contact: Contact) {
  await openAddContact(page, flatId)
  await fillContact(page, contact)
  await page.getByRole('button', { name: 'Save contact' }).click()
  await expect(page).toHaveURL(new RegExp(`/properties/${flatId}$`))
  await waitForHydration(page)
}

/** Opens a contact's form from the card, by its name. */
export async function openContact(page: Page, name: string) {
  await buildingCard(page)
    .getByRole('link', { name: `Edit contact ${name}` })
    .click()
  await waitForHydration(page)
}

/** The notes' headings and texts. */
export type Notes = Partial<
  Record<'Sauna' | 'Laundry room' | 'Waste' | 'Parking' | 'Other', string>
>

/** Opens the notes form from the card. */
export async function openNotes(page: Page) {
  await buildingCard(page)
    .getByRole('link', { name: /^(Add|Edit) notes$/ })
    .click()
  await waitForHydration(page)
}

/** Writes the notes through the form and lands on the details page. */
export async function writeNotes(page: Page, flatId: string, notes: Notes) {
  await openNotes(page)
  for (const [label, value] of Object.entries(notes)) {
    await page.getByRole('textbox', { name: label }).fill(value)
  }
  await page.getByRole('button', { name: 'Save notes' }).click()
  await expect(page).toHaveURL(new RegExp(`/properties/${flatId}$`))
  await waitForHydration(page)
}
