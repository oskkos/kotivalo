// Kotivalo Plus ja ilmaisversio: a free account of its own with three flats
// added while it had Plus, so the demo accounts (which have Plus) don't
// change. It shows the choice of the active flat, the read-only flats, the
// new flat page at the limit and the account page's card.
import { expect, test, type Page } from '@playwright/test'
import { setPlus } from '../../../e2e/support/plus'
import {
  signIn,
  uniqueEmail,
  waitForHydration,
} from '../../../e2e/support/sign-in'
import { shot } from './shot'
import { fillInFlat, flatId, language, typedDate, ui } from './ui'

// A fresh account, not Annika's demo state.
test.use({ storageState: { cookies: [], origins: [] } })

const LANGUAGE_NAMES = {
  fi: 'language_fi',
  sv: 'language_sv',
  en: 'language_en',
} as const

const flats = ['Koivupolku 7 A 4', 'Kuusikuja 3 B 12', 'Rantatie 12 C 30']

async function toLanguage(page: Page) {
  await page.goto('/account')
  await waitForHydration(page)
  await page
    .getByRole('group', { name: /^(Language|Kieli|Språk)$/ })
    .getByRole('button', { name: ui(LANGUAGE_NAMES[language()]) })
    .click()
  await expect(
    page.getByRole('heading', { level: 1, name: ui('account_title') }),
  ).toBeVisible()
}

test('Kotivalo Plus and the free version', async ({ page }) => {
  test.setTimeout(180_000)
  const email = uniqueEmail('ilmainen')
  await signIn(page, email, 'Annika Kotivalo')
  await toLanguage(page)
  await setPlus(page.request, email)
  // A new account: the shared addFlat() expects a flat on the list already.
  const ids: string[] = []
  for (const streetAddress of flats) {
    await page.goto('/properties/new')
    await fillInFlat(page, {
      streetAddress,
      postcode: '33100',
      city: 'Tampere',
      rooms: 2,
      floorArea: '48,5',
      ownedSince: typedDate(2024, 1, 1),
    })
    await page.getByRole('button', { name: ui('property_save') }).click()
    await expect(page).toHaveURL(/\/properties\/(?!new$)[^/]+$/)
    await page.goto('/')
    await waitForHydration(page)
    ids.push(await flatId(page, streetAddress))
  }
  await setPlus(page.request, email, false)

  // The choice of the active flat on the flats list.
  await page.goto('/')
  await waitForHydration(page)
  const card = page.getByRole('region', { name: ui('plus_choose_title') })
  await expect(card).toBeVisible()
  await shot(page, 'plus-choose-card')

  await card.getByRole('button', { name: ui('plus_choose_open') }).click()
  const dialog = page.getByRole('dialog', { name: ui('plus_choose_title') })
  await dialog.getByRole('radio', { name: flats[1] }).check()
  await shot(page, 'plus-choose-dialog')

  await dialog.getByRole('button', { name: ui('plus_choose_confirm') }).click()
  await expect(dialog).toBeHidden()
  await expect(card).toBeHidden()
  await page.getByRole('status').waitFor({ state: 'hidden', timeout: 10_000 })
  await shot(page, 'plus-read-only-cards')

  // A read-only flat's details page.
  await page.goto(`/properties/${ids[0]}`)
  await waitForHydration(page)
  await expect(
    page.getByRole('region', { name: ui('plus_band_title') }),
  ).toBeVisible()
  await shot(page, 'plus-read-only-band')

  // The new flat page at the limit.
  await page.goto('/properties/new')
  await waitForHydration(page)
  await expect(
    page.getByRole('heading', { name: ui('plus_free_limit_title') }),
  ).toBeVisible()
  await shot(page, 'plus-free-limit')

  // The account page's card.
  await page.goto('/account')
  await waitForHydration(page)
  await expect(
    page.getByRole('region', { name: ui('plus_card_free_title') }),
  ).toBeVisible()
  await shot(page, 'plus-account-card')
})
