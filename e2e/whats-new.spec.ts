import { expect, test, type Page } from '@playwright/test'
import { checkAccessibility } from './support/axe'
import { demoPeople, enterAs, playDemo } from './support/demo'
import { FINNISH, SWEDISH } from './support/language'
import { signIn, uniqueEmail, waitForHydration } from './support/sign-in'
import {
  NEWS,
  newestNews,
  newsName,
  newsText,
  openWhatsNew,
  setNewsSeen,
} from './support/whats-new'
import type { Entry } from '../src/features/whats-new/entries'
import { formatMonth } from '../src/lib/format'

test.use(FINNISH)

type Big = Extract<Entry, { size: 'big' }>

// The entries change with every feature, so the tests pick theirs from the
// list by what they need, never by name.
const isBig = (entry: Entry): entry is Big => entry.size === 'big'

const bottomNav = (page: Page) =>
  page.getByRole('navigation', { name: 'Päänavigaatio' })

const accountWithDot = (page: Page) =>
  bottomNav(page).getByRole('link', { name: newsName('Tili', 'uutta') })

const account = (page: Page) =>
  bottomNav(page).getByRole('link', { name: 'Tili', exact: true })

const row = (page: Page) =>
  page.getByRole('main').getByRole('link', { name: /^Mitä uutta/ })

/** A new account that has seen nothing, on the flats list. */
async function signInUnseen(page: Page, name: string): Promise<string> {
  const email = uniqueEmail(name)
  await signIn(page, email, 'Annika')
  await setNewsSeen(page.request, email)
  await page.goto('/')
  await waitForHydration(page)
  return email
}

test.describe('The page of what is new', () => {
  test('Reading what is new', async ({ page }, testInfo) => {
    await signIn(page, uniqueEmail('uutuudet'), 'Annika')
    await openWhatsNew(page)

    await expect(
      page.getByRole('heading', { level: 1, name: 'Mitä uutta' }),
    ).toBeVisible()
    // The newest month with both a big entry and an improvement.
    const improvement = newestNews(
      (entry): entry is Entry =>
        !isBig(entry) &&
        NEWS.some((other) => isBig(other) && other.month === entry.month),
    )
    const big = newestNews(
      (entry): entry is Big =>
        isBig(entry) && entry.month === improvement.month,
    )
    const [year, number] = big.month.split('-').map(Number)
    const month = page.getByRole('region', {
      name: formatMonth(year, number, 'fi'),
    })
    const entry = month.getByRole('article', {
      name: newsText(big, 'title', 'fi'),
      exact: true,
    })
    await expect(entry).toContainText(newsText(big, 'text', 'fi'))
    await expect(
      month.getByRole('heading', { level: 3, name: 'Myös parannettu' }),
    ).toBeVisible()
    await expect(
      month
        .getByRole('listitem')
        .filter({ hasText: newsText(improvement, 'text', 'fi') }),
    ).toBeVisible()
    await checkAccessibility(page, testInfo, "what's new")
  })

  test('Going back to the account page', async ({ page }) => {
    await signIn(page, uniqueEmail('takaisin'), 'Annika')
    await openWhatsNew(page)

    await page.getByRole('link', { name: 'Takaisin tilille' }).click()

    await expect(page).toHaveURL('/account')
  })

  test.describe('in Swedish', () => {
    test.use(SWEDISH)

    test('An entry leads to the guide', async ({ page }) => {
      await signIn(page, uniqueEmail('guide'), 'Annika')
      await openWhatsNew(page)

      const big = newestNews(isBig)
      const link = page
        .getByRole('article', {
          name: newsText(big, 'title', 'sv'),
          exact: true,
        })
        .getByRole('link')
      await expect(link).toHaveAttribute(
        'href',
        `https://ohje.kotivalo.app/sv/${big.guide}/`,
      )
      await expect(link).toHaveAttribute('target', '_blank')
    })
  })
})

test.describe('The Plus mark in the app', () => {
  test("A Plus feature's entry is marked", async ({ page }) => {
    await signIn(page, uniqueEmail('pekka'), 'Pekka')
    await openWhatsNew(page)

    const plus = newestNews((entry): entry is Big => isBig(entry) && entry.plus)
    await expect(
      page
        .getByRole('article', {
          name: newsText(plus, 'title', 'fi'),
          exact: true,
        })
        .getByRole('img', { name: 'Kotivalo Plus' }),
    ).toBeVisible()
  })
})

test.describe('What is new on the account page', () => {
  test('Opening what is new from the account page', async ({
    page,
  }, testInfo) => {
    await signInUnseen(page, 'rivi')
    await account(page).or(accountWithDot(page)).click()
    await expect(row(page)).toContainText(
      newsText(newestNews(isBig), 'title', 'fi'),
    )
    await checkAccessibility(page, testInfo, 'account with the dot')

    await row(page).click()

    await expect(page).toHaveURL('/account/whats-new')
  })
})

test.describe('The dot for what is new', () => {
  test('A new big entry lights the dot', async ({ page }, testInfo) => {
    await signInUnseen(page, 'piste')

    await expect(accountWithDot(page)).toBeVisible()
    await checkAccessibility(page, testInfo, 'flats with the dot')
  })

  test('the dot leaves the bottom bar at the bottom of the window', async ({
    page,
  }) => {
    await signInUnseen(page, 'palkki')
    await expect(accountWithDot(page)).toBeVisible()

    // Nothing may reach below the bar: it would scroll away from the bottom.
    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight)
    })
    const gap = await bottomNav(page).evaluate(
      (bar) => window.innerHeight - bar.getBoundingClientRect().bottom,
    )
    expect(Math.abs(gap)).toBeLessThan(1)
  })

  test('No dot in the demo', async ({ page, browser }) => {
    const people = await demoPeople(browser)
    await setNewsSeen(page.request, `annika.demo${people.tag}@example.com`)
    await playDemo(page, people)
    await enterAs(page, 'Annika')

    await expect(account(page)).toBeVisible()
    await expect(accountWithDot(page)).toHaveCount(0)
  })
})

test.describe('Opening the page marks what is new as seen', () => {
  test('Opening the page clears the dot', async ({ page }) => {
    await signInUnseen(page, 'kuittaus')
    await accountWithDot(page).click()
    await expect(row(page)).toHaveAccessibleName(/, uutta/)
    await row(page).click()
    await page.getByRole('link', { name: 'Takaisin tilille' }).click()
    await expect(page).toHaveURL('/account')

    await expect(account(page)).toBeVisible()
    await expect(row(page)).not.toHaveAccessibleName(/, uutta/)
    await page.reload()
    await waitForHydration(page)
    await expect(account(page)).toBeVisible()
    await expect(accountWithDot(page)).toHaveCount(0)
  })
})

test.describe('A new account has nothing new', () => {
  test('A new user has no dot', async ({ page }) => {
    await signIn(page, uniqueEmail('uusi'), 'Annika')
    await waitForHydration(page)

    await expect(account(page)).toBeVisible()
    await expect(accountWithDot(page)).toHaveCount(0)
    await openWhatsNew(page)
    await expect(page.getByRole('article').first()).toBeVisible()
  })

  test('Changing the name marks nothing', async ({ page }) => {
    await signInUnseen(page, 'nimi')
    await page.goto('/account')
    await waitForHydration(page)

    await page.getByRole('button', { name: 'Muuta nimeä' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('textbox').fill('Anni')
    await dialog.getByRole('button', { name: /Tallenna/ }).click()
    await expect(page.getByText('Anni', { exact: true })).toBeVisible()

    await expect(accountWithDot(page)).toBeVisible()
  })
})
