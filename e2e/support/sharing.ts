// Sharing a flat from Playwright: an owner with a flat, the Ownership and
// sharing page, and a second user who is invited or has accepted. The app is
// in English (the browser's language).
import { expect, type Browser, type Page } from '@playwright/test'
import { addFlat, card, flatId, kuusikuja } from './flats'
import { signIn, uniqueEmail, waitForHydration } from './sign-in'
import { setPlus } from './plus'

/**
 * Signs in as a new owner named Annika and adds Kuusikuja; returns its id.
 * With `plus`, Annika has Kotivalo Plus, for tests that add more flats.
 */
export async function ownerWithFlat(
  page: Page,
  { plus = false }: { plus?: boolean } = {},
): Promise<string> {
  const email = uniqueEmail('omistaja')
  await signIn(page, email, 'Annika')
  if (plus) {
    await setPlus(page.request, email)
  }
  // Owned since before the changes the tests record.
  await addFlat(page, { ...kuusikuja, ownedSince: '12/06/2022' })
  return flatId(page, kuusikuja.streetAddress)
}

export async function openSharing(page: Page, id: string) {
  await page.goto(`/properties/${id}/sharing`)
  await waitForHydration(page)
}

export async function invite(page: Page, email: string) {
  await page.getByRole('textbox', { name: 'Email' }).fill(email)
  await page.getByRole('button', { name: 'Send invitation' }).click()
}

export const pending = (page: Page) =>
  page
    .getByRole('heading', { name: 'Waiting for a reply' })
    .locator('xpath=following-sibling::*[1]')

/**
 * Annika invites a new user, who signs in as Jussi in their own browser.
 * Returns the flat's id and Jussi's page, on `/` with the invitation.
 */
export async function invited(
  page: Page,
  browser: Browser,
  options: { plus?: boolean } = {},
) {
  const id = await ownerWithFlat(page, options)
  await openSharing(page, id)
  const email = uniqueEmail('jussi')
  await invite(page, email)
  await expect(pending(page)).toContainText(email)

  const jussi = await browser.newPage()
  await signIn(jussi, email, 'Jussi')
  await waitForHydration(jussi)
  return { id, jussi, jussiEmail: email }
}

export const invitationCard = (page: Page) =>
  page.getByRole('list', { name: 'Invitations' }).getByRole('listitem')

/** Jussi accepts, and the flat is on his list. */
export async function accepted(
  page: Page,
  browser: Browser,
  options: { plus?: boolean } = {},
) {
  const { id, jussi, jussiEmail } = await invited(page, browser, options)
  await invitationCard(jussi).getByRole('button', { name: 'Accept' }).click()
  await expect(card(jussi, kuusikuja.streetAddress)).toBeVisible()
  return { id, jussi, jussiEmail }
}

/**
 * Annika and Jussi own the flat with 50 % each from 1 March 2025: Jussi
 * accepts, and Annika splits the ownership equally.
 */
export async function coOwned(
  page: Page,
  browser: Browser,
  options: { plus?: boolean } = {},
) {
  const { id, jussi, jussiEmail } = await accepted(page, browser, options)
  await openSharing(page, id)
  await page.getByRole('button', { name: 'Change ownership' }).click()
  await page.getByRole('button', { name: 'Equal shares' }).click()
  await page.getByRole('textbox', { name: 'From' }).fill('01/03/2025')
  await page.getByRole('button', { name: 'Save ownership change' }).click()
  // The form's preview shows the same shares, and the save button's name
  // changes while it saves: the form closes only once it is saved.
  await expect(page.getByRole('textbox', { name: 'From' })).toHaveCount(0)
  await expect(page.getByText('You 50% · Jussi 50%').first()).toBeVisible()
  return { id, jussi, jussiEmail }
}

/**
 * An owner turns the member's *Can record* switch on (or off with
 * `granted = false`) on the Ownership and sharing page.
 */
export async function grantRecording(
  page: Page,
  id: string,
  { name = 'Jussi', granted = true }: { name?: string; granted?: boolean } = {},
) {
  await openSharing(page, id)
  const toggle = page.getByRole('switch', { name: `${name} can record` })
  if ((await toggle.isChecked()) !== granted) {
    await toggle.click()
  }
  if (granted) {
    await expect(toggle).toBeChecked()
  } else {
    await expect(toggle).not.toBeChecked()
  }
}
