// The demo accounts: Annika Kotivalo and her co-owner Oskari Kotivalo, with
// flats, a tenancy, charges, rent payments, entries and a document, all
// filled in through the app's own forms with the e2e helpers (English, the
// helpers' language) and then switched to the project's language: each
// language has a pair of its own (`demo-fi`, `demo-sv`, `demo-en`). Their
// signed-in states are saved for the capture scripts (design.md, decision 5).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { pdfFile, addDocument } from '../../../e2e/support/documents'
import { addFlat, card, flatId } from '../../../e2e/support/flats'
import {
  addFinancingCharge,
  openAmounts,
  setAmount,
  setTreatment,
} from '../../../e2e/support/amounts'
import {
  currentTenancyId,
  openRentMonth,
  recordPayment,
} from '../../../e2e/support/rent-payments'
import {
  invitationCard,
  invite,
  openSharing,
  pending,
} from '../../../e2e/support/sharing'
import { setPlus } from '../../../e2e/support/plus'
import { signIn, waitForHydration } from '../../../e2e/support/sign-in'
import { addFee, addTenant, changeRent } from '../../../e2e/support/tenancies'
import { jpegPhoto, logEntry } from '../../../e2e/support/transactions'
import { addUsageCharge } from '../../../e2e/support/usage-charges'
import {
  aino,
  demoEmails,
  eero,
  koivukatu,
  LAST_YEAR,
  paidMonths,
  satamakatu,
  THIS_MONTH,
  THIS_YEAR,
  typed,
} from './demo.ts'
import { dismissInstallCardIn } from './install-card.ts'
import { authFiles, FILLED } from './paths.ts'
import { language, ui } from './ui.ts'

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
  const oskari = await browser.newPage({ locale: 'en-US' })
  await signIn(oskari, emails().oskari, 'Oskari Kotivalo')
  // Both hold several flats, so both have Plus (the test hook). The Plus chip
  // shows only to users without Plus, so the shots don't change.
  await setPlus(page.request, emails().annika)
  await setPlus(page.request, emails().oskari)
  if ((await card(page, koivukatu.streetAddress).count()) === 0) {
    await fillInDemoData(page, oskari)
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

async function fillInDemoData(page: Page, oskari: Page): Promise<void> {
  // Annika's first flat, owned since the start of last year.
  await addFlat(page, {
    ...koivukatu,
    ownedSince: typed(LAST_YEAR, 1, 1),
  })
  const id = await flatId(page, koivukatu.streetAddress)

  // Oskari is invited, accepts, and the shares become equal in July last year.
  await openSharing(page, id)
  await invite(page, emails().oskari)
  // Saved before Oskari opens the app, or his page has no invitation.
  await expect(pending(page)).toContainText(emails().oskari)
  await oskari.goto('/')
  await waitForHydration(oskari)
  await invitationCard(oskari).getByRole('button', { name: 'Accept' }).click()
  await expect(card(oskari, koivukatu.streetAddress)).toBeVisible()
  await openSharing(page, id)
  await page.getByRole('button', { name: 'Change ownership' }).click()
  await page.getByRole('button', { name: 'Equal shares' }).click()
  await page.getByRole('textbox', { name: 'From' }).fill(typed(LAST_YEAR, 7, 1))
  await page.getByRole('button', { name: 'Save ownership change' }).click()
  await expect(
    page.getByText('You 50% · Oskari Kotivalo 50%').first(),
  ).toBeVisible()

  // The tenancy since last April: rent 890 €, 910 € from January.
  await addTenant(page, id, {
    ...aino,
    contractMade: typed(LAST_YEAR, 3, 15),
    start: typed(LAST_YEAR, 4, 1),
    rent: '890',
    dueDay: '5',
    deposit: '1780',
    occupants: '1',
  })
  await changeRent(page, '910', typed(THIS_YEAR, 1, 1))
  await addFee(page, {
    kind: 'Parking space',
    amount: '25',
    from: typed(LAST_YEAR, 4, 1),
  })

  // The housing company's charges and the water charge.
  await openAmounts(page, id)
  await setAmount(page, 'Maintenance charge', '215', typed(LAST_YEAR, 1, 1))
  await addFinancingCharge(page, 'Putkiremontti', '86', typed(LAST_YEAR, 1, 1))
  await setTreatment(page, 'Placed in reserve', typed(LAST_YEAR, 1, 1))
  await addUsageCharge(page, id, {
    kind: 'Water charge',
    amount: '22',
    from: typed(LAST_YEAR, 4, 1),
  })

  // The rent has been paid on the 5th since April.
  const tenancy = await currentTenancyId(page, id)
  for (const { month, paidOn } of paidMonths()) {
    await openRentMonth(page, id, tenancy, month)
    await recordPayment(page, { paidOn })
  }

  // Entries and a document.
  await logEntry(page, id, {
    category: 'Insurance',
    amount: '96',
    date: typed(LAST_YEAR, 1, 15),
    note: 'Kotivakuutus',
  })
  await logEntry(page, id, {
    category: 'Annual repair',
    amount: '420',
    date: typed(LAST_YEAR, 5, 12),
    note: 'Keittiön hana ja hanan asennus',
  })
  // This year's entry, with a receipt (1 January is never in the future).
  await logEntry(page, id, {
    category: 'Other expense',
    amount: '39',
    date: typed(THIS_YEAR, 1, 1),
    note: 'Vuokrailmoitus',
    receipt: await jpegPhoto(page, 600, 900),
  })
  await addDocument(page, id, {
    file: pdfFile('vuokrasopimus.pdf'),
    kind: 'Lease',
    name: 'Vuokrasopimus Aino Koski',
    date: typed(LAST_YEAR, 3, 15),
  })

  // The second flat: Annika's alone, with a tenancy that ended last year and
  // a deposit not yet returned.
  await addFlat(page, { ...satamakatu, ownedSince: typed(LAST_YEAR, 1, 1) })
  const second = await flatId(page, satamakatu.streetAddress)
  await addTenant(page, second, {
    ...eero,
    contractMade: typed(LAST_YEAR, 1, 20),
    start: typed(LAST_YEAR, 2, 1),
    rent: '640',
    deposit: '1280',
    ending: {
      by: 'Tenant',
      noticeDate: typed(LAST_YEAR, 11, 1),
      lastDay: typed(LAST_YEAR, 12, 31),
    },
  })
}
