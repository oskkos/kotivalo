// Muutoshistoria: a fresh account with Kotivalo Plus, so the demo accounts
// don't change. It adds a flat and two entries, then shows the details page's
// section of the latest changes and the change history page.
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

async function addRepair(page: Page, id: string, amount: string) {
  await page.goto(`/transactions/new?propertyId=${id}`)
  await waitForHydration(page)
  await page
    .getByRole('button', {
      name: ui('transactions_category_annual_repair'),
      exact: true,
    })
    .click()
  await page
    .getByRole('textbox', { name: ui('transactions_amount') })
    .fill(amount)
  await page
    .getByRole('button', { name: ui('transactions_save_expense') })
    .click()
  await expect(page).toHaveURL(/\/transactions(\?|$)/)
}

test('The latest changes and the change history page', async ({ page }) => {
  test.setTimeout(180_000)
  const email = uniqueEmail('muutokset')
  await signIn(page, email, 'Annika Kotivalo')
  await toLanguage(page)
  await setPlus(page.request, email)
  // A new account: the shared addFlat() expects a flat on the list already.
  await page.goto('/properties/new')
  await fillInFlat(page, {
    streetAddress: 'Kuusikuja 3 B 12',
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
  const id = await flatId(page, 'Kuusikuja 3 B 12')
  await addRepair(page, id, '85')
  await addRepair(page, id, '120')

  await page.goto(`/properties/${id}`)
  await waitForHydration(page)
  const section = page.getByRole('region', { name: ui('change_section_title') })
  await expect(section.getByRole('listitem')).toHaveCount(3)
  await section.scrollIntoViewIfNeeded()
  await shot(page, 'changes-section')

  await section.getByRole('link', { name: ui('change_show_all') }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: ui('change_page_title') }),
  ).toBeVisible()
  await shot(page, 'changes-page', { fullPage: true })
})
