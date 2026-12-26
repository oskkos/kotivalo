// Kysy verotuksesta: the card on the Taxes page, a ready question, an answer
// to a question of Annika's own (she has Plus; the capture AI answers), and a
// free account's page with the line on Plus.
import { expect, test, type Page } from '@playwright/test'
import {
  signIn,
  uniqueEmail,
  waitForHydration,
} from '../../../e2e/support/sign-in'
import { LAST_YEAR } from './demo'
import { shot } from './shot'
import { language, ui } from './ui'

const LANGUAGE_NAMES = {
  fi: 'language_fi',
  sv: 'language_sv',
  en: 'language_en',
} as const

const QUESTIONS = {
  fi: 'Voinko vähentää 900 euron jääkaapin kerralla?',
  sv: 'Kan jag dra av en kyl på 900 euro på en gång?',
  en: 'Can I deduct a €900 fridge all at once?',
} as const

async function openTaxHelp(page: Page) {
  await page.goto('/year-summary/ask')
  await expect(
    page.getByRole('heading', { level: 1, name: ui('tax_help_title') }),
  ).toBeVisible()
  await waitForHydration(page)
}

test('The tax help card on the Taxes page', async ({ page }) => {
  await page.goto(`/year-summary?year=${String(LAST_YEAR)}`)
  await waitForHydration(page)
  const card = page.getByRole('link', {
    name: new RegExp(ui('tax_help_title')),
  })
  await expect(card).toBeVisible()
  await shot(page, 'tax-help-card')
})

test('A ready question and an answer of one’s own', async ({ page }) => {
  test.setTimeout(120_000)
  await openTaxHelp(page)
  await shot(page, 'tax-help', { fullPage: true })

  await page.getByRole('button', { expanded: false }).first().click()
  await expect(page.getByRole('button', { expanded: true })).toHaveCount(1)
  await shot(page, 'tax-help-ready', { fullPage: true })

  await page
    .getByRole('textbox', { name: ui('tax_help_form_label') })
    .fill(QUESTIONS[language()])
  await page
    .getByRole('button', { name: ui('tax_help_ask'), exact: true })
    .click()
  await expect(
    page.getByRole('region', { name: ui('tax_help_answer_heading') }),
  ).toBeVisible()
  await shot(page, 'tax-help-answer', { fullPage: true })
})

test.describe('Without Plus', () => {
  // A fresh account, not Annika's demo state.
  test.use({ storageState: { cookies: [], origins: [] } })

  test('The line on Plus', async ({ page }) => {
    test.setTimeout(120_000)
    await signIn(page, uniqueEmail('kysy'), 'Annika Kotivalo')
    await page.goto('/account')
    await waitForHydration(page)
    await page
      .getByRole('group', { name: /^(Language|Kieli|Språk)$/ })
      .getByRole('button', { name: ui(LANGUAGE_NAMES[language()]) })
      .click()
    await expect(
      page.getByRole('heading', { level: 1, name: ui('account_title') }),
    ).toBeVisible()
    await openTaxHelp(page)
    await expect(page.getByText(ui('tax_help_plus_line'))).toBeVisible()
    await shot(page, 'tax-help-free', { fullPage: true })
  })
})
