// Flats from Playwright, through the app's own forms. The app is in English
// (the browser's language) unless a test sets another locale.
import { expect, type Page } from '@playwright/test'
import { waitForHydration } from './sign-in'

/**
 * "Owned since" for a flat whose test gives none: the field has no default and
 * is required. Typed as `dd/mm/yyyy`, which every language of the app reads.
 */
export const DEFAULT_OWNED_SINCE = '01/01/2020'

export async function fillInFlat(
  page: Page,
  flat: {
    streetAddress: string
    postcode: string
    city: string
    rooms: string
    floorArea: string
    /** "Owned since", as typed; `DEFAULT_OWNED_SINCE` when not given. */
    ownedSince?: string
    /** The housing company section, left empty when not given. */
    housingCompanyName?: string
    businessId?: string
    apartmentNumber?: string
  },
) {
  // Typing before hydration is lost when React takes over the form.
  await waitForHydration(page)
  await page
    .getByRole('textbox', { name: 'Street address' })
    .fill(flat.streetAddress)
  await page.getByRole('textbox', { name: 'Postcode' }).fill(flat.postcode)
  await page.getByRole('textbox', { name: 'City' }).fill(flat.city)
  await page.getByRole('button', { name: flat.rooms }).click()
  await page
    .getByRole('textbox', { name: 'Floor area (m²)' })
    .fill(flat.floorArea)
  const housing = {
    'Housing company name': flat.housingCompanyName,
    'Business ID': flat.businessId,
    'Apartment number': flat.apartmentNumber,
  }
  for (const [name, value] of Object.entries(housing)) {
    if (value !== undefined) {
      await page.getByRole('textbox', { name }).fill(value)
    }
  }
  await page
    .getByRole('textbox', { name: 'Owned since' })
    .fill(flat.ownedSince ?? DEFAULT_OWNED_SINCE)
}

/**
 * Adds a flat through the form, waits for the new flat's details page, where
 * saving lands, and opens the list: a caller stays on the list as before.
 */
export async function addFlat(
  page: Page,
  flat: Parameters<typeof fillInFlat>[1],
) {
  await page.goto('/properties/new')
  await waitForHydration(page)
  await fillInFlat(page, flat)
  await page.getByRole('button', { name: 'Save flat' }).click()
  await expect(page).toHaveURL(/\/properties\/(?!new$)[^/]+$/)
  await page.goto('/')
  await waitForHydration(page)
}

/**
 * A flat's card on the list. The lists of what needs attention name their
 * flats too, and are labelled, so a card is an item of an unlabelled list.
 */
export const card = (page: Page, streetAddress: string) =>
  page.locator('ul:not([aria-label]) > li').filter({ hasText: streetAddress })

/** The id of a flat on the list, from its card's link. */
export async function flatId(page: Page, streetAddress: string) {
  const href = await card(page, streetAddress)
    .getByRole('link')
    .getAttribute('href')
  const id = /\/properties\/([^/]+)$/.exec(href ?? '')?.[1]
  if (id === undefined) {
    throw new Error(`No link on the card of ${streetAddress}`)
  }
  return id
}

export const housingCompany = {
  housingCompanyName: 'As Oy Kuusikuja 3',
  businessId: '2345678-0',
  apartmentNumber: 'B 12',
}

export const kuusikuja = {
  streetAddress: 'Kuusikuja 3 B 12',
  postcode: '33100',
  city: 'Tampere',
  rooms: '2 rooms',
  floorArea: '48,5',
}

/** Archives the flat from its details page's menu and lands on the list. */
export async function archiveFlat(page: Page, id: string) {
  await page.goto(`/properties/${id}`)
  await waitForHydration(page)
  await page.getByRole('button', { name: 'More actions' }).click()
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: 'Archive flat' })
    .click()
  await page
    .getByRole('dialog', { name: 'Archive the flat?' })
    .getByRole('button', { name: 'Archive' })
    .click()
  await expect(page).toHaveURL(/\/$/)
}
