// The demo accounts: Annika Kotivalo and her co-owner Oskari Kotivalo, with
// flats, a tenancy, charges, rent payments, entries and a document, all
// filled in through the app's own forms with the e2e helpers (English, the
// helpers' language) and then switched to the project's language: each
// language has a pair of its own (`demo-fi`, `demo-sv`, `demo-en`). Their
// signed-in states are saved for the capture scripts (design.md, decision 5).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { card } from '../../../e2e/support/flats'
import { setPlus } from '../../../e2e/support/plus'
import { signIn, waitForHydration } from '../../../e2e/support/sign-in'
import { demoEmails, koivukatu, THIS_MONTH } from './demo.ts'
import { fillInDemoData } from './demo-data.ts'
import { dismissInstallCardIn } from './install-card.ts'
import { authFiles, FILLED } from './paths.ts'
import { language, ui } from './ui.ts'
import { ENGLISH } from '../../../e2e/support/language'

/** The project's demo accounts' files and addresses. */
const files = () => authFiles(language())
const emails = () => demoEmails(language())

const LANGUAGE_NAMES = {
  fi: 'language_fi',
  sv: 'language_sv',
  en: 'language_en',
} as const

/** Switches the account to the project's language on the account page. */
async function switchLanguage(page: Page): Promise<void> {
  await page.goto('/account')
  await waitForHydration(page)
  // The account may be in any language; the language names are the same in all.
  await page
    .getByRole('group', { name: /^(Language|Kieli|Språk)$/ })
    .getByRole('button', { name: ui(LANGUAGE_NAMES[language()]) })
    .click()
  await expect(
    page.getByRole('heading', { level: 1, name: ui('account_title') }),
  ).toBeVisible()
}

/**
 * Whether the saved states still sign in to a database that has the demo
 * data (a local rerun). Codes are limited to 5 an hour per address, so a
 * rerun reuses the sessions rather than signing in again.
 */
async function savedStatesWork(browser: Browser): Promise<boolean> {
  if (
    !existsSync(files().annika) ||
    !existsSync(files().oskari) ||
    !existsSync(files().accounts) ||
    readFileSync(files().accounts, 'utf8') !== emails().annika
  ) {
    return false
  }
  const context = await browser.newContext({ storageState: files().annika })
  const page = await context.newPage()
  const baseURL = test.info().project.use.baseURL ?? ''
  await page.goto(`${baseURL}/`)
  await waitForHydration(page)
  const works =
    !page.url().includes('/sign-in') &&
    (await card(page, koivukatu.streetAddress).count()) > 0
  await context.close()
  return works
}

/** The month each demo address's data was filled in, `YYYY-MM`. */
function filledMonths(): Partial<Record<string, string>> {
  return existsSync(FILLED)
    ? (JSON.parse(readFileSync(FILLED, 'utf8')) as Record<string, string>)
    : {}
}

function recordFilled(month: string): void {
  writeFileSync(
    FILLED,
    JSON.stringify({ ...filledMonths(), [emails().annika]: month }, null, 2),
  )
}

/**
 * The demo data's dates follow the month it was filled in (the rent is paid
 * up to the month before), so data from another month is stale. A local
 * database keeps the old accounts, so fresh data needs new addresses. When
 * no month is recorded, the first run that finds the data has already signed
 * in (if the saved sessions didn't work); it records the month as unknown,
 * so later runs fail before signing in and using up the codes' hourly limit.
 */
function staleData(month: string | undefined): Error {
  if (month === undefined) {
    recordFilled('unknown')
  }
  const when =
    month === undefined || month === 'unknown' ? 'an unknown month' : month
  return new Error(
    `The demo data of ${emails().annika} is from ${when}, not ${THIS_MONTH}. ` +
      `Rerun with fresh demo accounts: GUIDE_DEMO_TAG=${THIS_MONTH.replace('-', '')}`,
  )
}

test('The demo accounts and their data', async ({ page, browser }) => {
  test.setTimeout(600_000)
  mkdirSync(files().dir, { recursive: true })
  const filled = filledMonths()[emails().annika]
  if (filled !== undefined && filled !== THIS_MONTH) {
    throw staleData(filled)
  }
  if (await savedStatesWork(browser)) {
    if (filled === undefined) {
      throw staleData(filled)
    }
    keepInstallCardAway()
    return
  }

  // Both accounts are signed in first. A rerun on a local database that has
  // this month's demo data signs in to the same accounts and adds nothing.
  await signIn(page, emails().annika, 'Annika Kotivalo')
  const oskari = await browser.newPage(ENGLISH)
  await signIn(oskari, emails().oskari, 'Oskari Kotivalo')
  // Both hold several flats, so both have Plus (the test hook). The Plus chip
  // shows only to users without Plus, so the shots don't change.
  await setPlus(page.request, emails().annika)
  await setPlus(page.request, emails().oskari)
  if ((await card(page, koivukatu.streetAddress).count()) === 0) {
    await fillInDemoData(page, oskari, emails().oskari)
    recordFilled(THIS_MONTH)
  } else if (filled === undefined) {
    throw staleData(filled)
  }

  // Both accounts in the project's language, and their states saved.
  await switchLanguage(page)
  await page.context().storageState({ path: files().annika })
  await switchLanguage(oskari)
  await oskari.context().storageState({ path: files().oskari })
  writeFileSync(files().accounts, emails().annika)
  await oskari.close()
  keepInstallCardAway()
})

/** The install card stays out of the other pages' shots (install-card.ts). */
function keepInstallCardAway(): void {
  const origin = test.info().project.use.baseURL ?? ''
  dismissInstallCardIn(files().annika, origin)
  dismissInstallCardIn(files().oskari, origin)
}
