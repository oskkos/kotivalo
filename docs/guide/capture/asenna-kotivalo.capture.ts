// Asenna Kotivalo puhelimeen: the flats list's install card on Android and on
// a computer, the iPhone instructions, and the account page's Sovellus
// section. The device is played by its user agent and the browser's install
// dialog is stubbed (e2e/support/install.ts); the system's own install dialog
// and share sheet can't be captured. The demo states keep the card dismissed
// for the other pages (install-card.ts), so each test clears it first.
import { expect, test, type Page } from '@playwright/test'
import { USER_AGENTS, stubInstallPrompt } from '../../../e2e/support/install'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { INSTALL_CARD_KEY } from './install-card.ts'
import { shot } from './shot'
import { ui } from './ui'

async function showCard(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    localStorage.removeItem(key)
  }, INSTALL_CARD_KEY)
}

const installCard = (page: Page) =>
  page.getByRole('region', { name: ui('install_card_title') })

/** Scrolls a section's top to the top of the screen. */
async function toTop(page: Page, name: string): Promise<void> {
  await page.getByRole('heading', { name, exact: true }).evaluate((heading) => {
    heading.scrollIntoView({ block: 'start' })
  })
}

test.describe('Android', () => {
  test.use({ userAgent: USER_AGENTS.chromeAndroid })

  test('The install card on Android', async ({ page }) => {
    await showCard(page)
    await stubInstallPrompt(page, 'dismissed')
    await page.goto('/')
    await waitForHydration(page)
    await expect(
      installCard(page).getByRole('button', { name: ui('install_start') }),
    ).toBeVisible()
    await toTop(page, ui('install_card_title'))
    await shot(page, 'install-card-android')
  })
})

test.describe('iPhone', () => {
  test.use({ userAgent: USER_AGENTS.iphone })

  test('The install instructions on an iPhone', async ({ page }) => {
    await page.goto('/account')
    await waitForHydration(page)
    await page
      .getByRole('region', { name: ui('install_app_title'), exact: true })
      .getByRole('button', { name: ui('install_show_steps') })
      .click()
    await expect(
      page.getByRole('heading', { name: ui('install_dialog_title') }),
    ).toBeVisible()
    await shot(page, 'install-ios-instructions')
  })
})

test.describe('Computer', () => {
  test('The install card on a computer', async ({ page }) => {
    await showCard(page)
    await page.goto('/')
    await waitForHydration(page)
    await expect(
      installCard(page).getByRole('img', { name: ui('install_qr_name') }),
    ).toBeVisible()
    await toTop(page, ui('install_card_title'))
    await shot(page, 'install-card-computer')
  })

  test('The app section on a computer', async ({ page }) => {
    await page.goto('/account')
    await waitForHydration(page)
    await expect(
      page.getByRole('img', { name: ui('install_qr_name') }),
    ).toBeVisible()
    await toTop(page, ui('install_app_title'))
    await shot(page, 'install-account-computer')
  })
})
