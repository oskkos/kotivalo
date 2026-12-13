// Jakaminen: inviting a user to a flat, accepting, what a member sees, and
// giving the member recording rights.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { demoEmails } from './demo'
import { addFlat, language, ui } from './ui'
import { authFiles } from './paths'
import { shot } from './shot'

test('Inviting and accepting', async ({ page, browser }) => {
  const jussiEmail = demoEmails(language()).jussi
  // A flat of its own, so the demo flats stay as other pages show them.
  const id = await addFlat(page, {
    streetAddress: 'Lehtotie 4 C 8',
    postcode: '33710',
    city: 'Tampere',
    rooms: 2,
    floorArea: '44',
  })
  await page.goto(`/properties/${id}/sharing`)
  await waitForHydration(page)
  await shot(page, 'sharing-page', { fullPage: true })

  await page
    .getByRole('textbox', { name: ui('sharing_invite_email') })
    .fill(jussiEmail)
  await page.getByRole('button', { name: ui('sharing_invite_send') }).click()
  await expect(page.getByText(jussiEmail, { exact: true })).toBeVisible()
  await shot(page, 'invitation-sent', { fullPage: true })

  const context = await browser.newContext({
    storageState: authFiles(language()).jussi,
    locale: `${language()}-FI`,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  })
  const jussi = await context.newPage()
  await jussi.goto('/')
  await waitForHydration(jussi)
  await shot(jussi, 'invitation-card')
  await jussi
    .getByRole('button', { name: ui('invitation_accept') })
    .first()
    .click()
  await expect(
    jussi.getByRole('listitem').filter({ hasText: 'Lehtotie 4 C 8' }).first(),
  ).toBeVisible()
  await shot(jussi, 'flat-shared')
  // Without recording rights the flat's page starts with the band that says
  // how to get them.
  await jussi.goto(`/properties/${id}`)
  await expect(
    jussi.getByRole('region', { name: ui('plus_band_title') }),
  ).toBeVisible()
  await shot(jussi, 'member-no-right-band')
  await context.close()

  await page.goto(`/properties/${id}/sharing`)
  await waitForHydration(page)
  await shot(page, 'sharing-members', { fullPage: true })

  const recording = page.getByRole('switch')
  await recording.click()
  await expect(recording).toBeChecked()
  await shot(page, 'sharing-recording', { fullPage: true })

  // The flat goes, so it doesn't show on the other pages (the year summary's
  // note of flats not included, for one).
  await page.goto(`/properties/${id}`)
  await waitForHydration(page)
  await page.getByRole('button', { name: ui('flat_details_menu') }).click()
  await page.getByRole('menuitem', { name: ui('property_delete') }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: ui('property_delete_confirm'), exact: true })
    .click()
  await expect(page).toHaveURL(/\/$/)
})
