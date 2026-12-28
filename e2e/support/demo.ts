// The open demo from Playwright (openspec: public-demo). The local build plays
// the demo for requests with `x-test-demo: <tag>`: its database is then read
// only, and the two people are the accounts `<role>.demo<tag>@example.com`,
// which are made here through the app's own forms first.
import { expect, type Browser, type Page } from '@playwright/test'
import { addFlat, card, kuusikuja } from './flats'
import { setPlus } from './plus'
import { signIn, waitForHydration } from './sign-in'
import { invite, invitationCard, openSharing, pending } from './sharing'
import { ENGLISH } from './language'

let sequence = 0

export const SHARED_FLAT = {
  streetAddress: 'Koivukatu 8 A 14',
  postcode: '33100',
  city: 'Tampere',
  rooms: '2 rooms',
  floorArea: '52',
}

export interface DemoPeople {
  tag: string
  /** The id of the flat both see. */
  sharedFlatId: string
}

/**
 * Annika with Kotivalo Plus and Koivukatu 8 A 14, and Oskari with a flat of
 * his own and the shared one, under a tag of their own.
 */
export async function demoPeople(browser: Browser): Promise<DemoPeople> {
  sequence += 1
  const tag = `${Date.now().toString(36)}-${String(process.pid)}-${String(sequence)}`
  const emailOf = (role: string) => `${role}.demo${tag}@example.com`
  const context = () => browser.newContext(ENGLISH)

  const annika = await (await context()).newPage()
  await signIn(annika, emailOf('annika'), 'Annika')
  await setPlus(annika.request, emailOf('annika'))
  await addFlat(annika, SHARED_FLAT)
  const href = await card(annika, SHARED_FLAT.streetAddress)
    .getByRole('link')
    .getAttribute('href')
  const sharedFlatId = href?.split('/').at(-1) ?? ''
  await openSharing(annika, sharedFlatId)
  await invite(annika, emailOf('oskari'))
  // Sent before Oskari signs in: a later invitation would be read as the email
  // with the sign-in code.
  await expect(pending(annika)).toContainText(emailOf('oskari'))

  const oskari = await (await context()).newPage()
  await signIn(oskari, emailOf('oskari'), 'Oskari')
  await waitForHydration(oskari)
  await invitationCard(oskari).getByRole('button', { name: 'Accept' }).click()
  await expect(card(oskari, SHARED_FLAT.streetAddress)).toBeVisible()
  await addFlat(oskari, kuusikuja)

  await annika.context().close()
  await oskari.context().close()
  return { tag, sharedFlatId }
}

/** Makes the page's requests the demo's, with the two people of `tag`. */
export async function playDemo(page: Page, { tag }: DemoPeople) {
  await page.setExtraHTTPHeaders({ 'x-test-demo': tag })
}

/** Chooses a role on `/demo` and waits for that person's flats list. */
export async function enterAs(page: Page, role: 'Annika' | 'Oskari') {
  await page.goto('/demo')
  await page.getByRole('button', { name: new RegExp(`^${role}`) }).click()
  await expect(page).toHaveURL(/\/$/)
  await waitForHydration(page)
}

export const demoBand = (page: Page) =>
  page.getByRole('complementary', { name: 'Demo' })
