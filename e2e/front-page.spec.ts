import { expect, test, type Page } from '@playwright/test'
import { addFlat, kuusikuja } from './support/flats'
import { runInstalled } from './support/install'
import {
  enterCode,
  signIn,
  uniqueEmail,
  waitForHydration,
} from './support/sign-in'
import { closeNewPurchases } from './support/payments'
import { ENGLISH, FINNISH, SWEDISH } from './support/language'

test.use(FINNISH)

const HEADING = /Vuokra-asunnon luvut valmiina veroilmoitukseen/

/** The section on the free version and Kotivalo Plus, in Finnish. */
const plans = (page: Page) =>
  page.locator('section').filter({
    has: page.getByRole('heading', { name: 'Ilmaisversio ja Kotivalo Plus' }),
  })

test.describe('The public front page', () => {
  test('A visitor sees the front page', async ({ page }) => {
    const response = await page.goto('/')

    expect(response?.status()).toBe(200)
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByText('Valoa vuokranantajan arkeen')).toBeVisible()
    await expect(
      page.getByRole('heading', { level: 1, name: HEADING }),
    ).toBeVisible()
    // On a 390 × 844 screen without scrolling.
    await expect(
      page.getByRole('link', { name: 'Kirjaudu sisään' }),
    ).toBeInViewport({ ratio: 1 })
  })

  test('The price on the front page', async ({ page }) => {
    await page.goto('/')

    await expect(plans(page)).toContainText(
      /49,00\s€\svuodessa tai 4,90\s€\skuukaudessa/,
    )
  })

  test('No price while nothing is sold', async ({ page }) => {
    await closeNewPurchases(page)
    await page.goto('/')

    await expect(plans(page)).toBeVisible()
    await expect(plans(page)).not.toContainText('€')
  })

  test('Opening the demo from the front page', async ({ page }) => {
    await page.goto('/')

    await expect(
      page.getByRole('link', { name: 'Kokeile demoa' }),
    ).toHaveAttribute('href', 'https://demo.kotivalo.app/?language=fi')
    await expect(page.getByText('Tiliä ei tarvita.')).toBeVisible()
  })

  test('Signing in from the front page', async ({ page }) => {
    await page.goto('/')
    await waitForHydration(page)
    await page.getByRole('link', { name: 'Kirjaudu sisään' }).click()

    await expect(page).toHaveURL(/\/sign-in$/)
    await expect(
      page.getByRole('textbox', { name: /sähköposti/i }),
    ).toBeVisible()
  })

  test.describe('in Swedish', () => {
    test.use({ ...SWEDISH, locale: 'en-US' })

    test('The front page in Swedish', async ({ page }) => {
      await page.goto('/')

      await expect(page.locator('html')).toHaveAttribute('lang', 'sv')
      await expect(page.getByRole('link', { name: 'Logga in' })).toBeVisible()
      await expect(
        page.getByRole('link', { name: 'Läs bruksanvisningen' }),
      ).toHaveAttribute('href', 'https://ohje.kotivalo.app/sv/')
    })
  })

  test.describe('in a Swedish browser', () => {
    test.use({ locale: 'sv-FI' })

    test('The front page is in Finnish until another language is chosen', async ({
      page,
    }) => {
      await page.goto('/')

      await expect(page.locator('html')).toHaveAttribute('lang', 'fi')
      await expect(
        page.getByRole('link', { name: 'Kirjaudu sisään' }),
      ).toBeVisible()
    })
  })

  test('Choosing the language on the front page', async ({ page }) => {
    await page.goto('/')
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Kieli: Suomi' }).click()
    await page.getByRole('menuitem', { name: 'English' }).click()

    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
    await waitForHydration(page)
    await page.getByRole('link', { name: 'Sign in' }).click()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Sign in to Kotivalo' }),
    ).toBeVisible()
  })
})

test.describe('The flats list stays at the root address for signed-in users', () => {
  test.describe('in English', () => {
    test.use(ENGLISH)

    test('A signed-in user gets the flats list', async ({ page }) => {
      await signIn(page, uniqueEmail('etusivu'), 'Annika')
      await addFlat(page, kuusikuja)

      const response = await page.goto('/')
      const html = (await response?.text()) ?? ''

      expect(html).toContain(kuusikuja.streetAddress)
      expect(html).not.toContain('ready for the tax return')
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Flats')
      await expect(page.getByRole('link', { name: 'Sign in' })).toHaveCount(0)
    })
  })

  test('A user without a name is still asked for one', async ({ page }) => {
    // A first sign-in leaves the account without a name.
    await enterCode(page, uniqueEmail('nimeton'))
    await expect(page).toHaveURL(/\/welcome/)

    await page.goto('/')

    await expect(page).toHaveURL('/welcome?redirect=%2F')
  })

  test('Opening the installed app signed out', async ({ page }) => {
    // The session ends on the server while the browser keeps its cookie.
    await signIn(page, uniqueEmail('paattynyt'))
    const cookies = await page.context().cookies()
    await page.goto('/account')
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Kirjaudu ulos' }).click()
    await expect(page).toHaveURL('/sign-in')
    await page.context().addCookies(cookies)

    await runInstalled(page)
    await page.goto('/')
    await waitForHydration(page)

    await expect(
      page.getByRole('heading', { level: 1, name: HEADING }),
    ).toBeVisible()
    await page.getByRole('link', { name: 'Kirjaudu sisään' }).click()
    await expect(page).toHaveURL(/\/sign-in$/)
  })
})

test.describe('The public pages for search engines', () => {
  test("The front page's metadata", async ({ page, baseURL: configured }) => {
    const baseURL = configured ?? ''
    await page.goto('/')

    await expect(page).toHaveTitle('Kotivalo – Valoa vuokranantajan arkeen')
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      'content',
      /Vuokra-asunnon luvut valmiina veroilmoitukseen/,
    )
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${baseURL}/`,
    )
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      'content',
      `${baseURL}/`,
    )
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      `${baseURL}/og-image.png`,
    )
    await expect(
      page.locator('meta[name="robots"][content="noindex"]'),
    ).toHaveCount(0)
    const image = await page.request.get('/og-image.png')
    expect(image.status()).toBe(200)
  })

  test("A signed-in user's flats list is not indexed", async ({ page }) => {
    await signIn(page, uniqueEmail('indeksi'))
    await page.goto('/')

    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex',
    )
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
  })

  test('The robots rules', async ({ request, baseURL: configured }) => {
    const baseURL = configured ?? ''
    const response = await request.get('/robots.txt')

    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('text/plain')
    const lines = (await response.text()).split('\n')
    expect(lines).toContain('Allow: /')
    expect(lines).toContain('Disallow: /api/')
    expect(lines).toContain(`Sitemap: ${baseURL}/sitemap.xml`)
  })

  test('The sitemap', async ({ request, baseURL: configured }) => {
    const baseURL = configured ?? ''
    const response = await request.get('/sitemap.xml')

    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('xml')
    const locations = [
      ...(await response.text()).matchAll(/<loc>([^<]+)<\/loc>/g),
    ].map((match) => match[1])
    expect(locations).toEqual([
      `${baseURL}/`,
      `${baseURL}/privacy`,
      `${baseURL}/terms`,
    ])
  })

  test('The sign-in page is not indexed', async ({ page }) => {
    await page.goto('/sign-in')

    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex',
    )
  })

  test('The privacy notice can be indexed', async ({
    page,
    baseURL: configured,
  }) => {
    const baseURL = configured ?? ''
    await page.goto('/privacy?from=%2F')

    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'index, follow',
    )
    await expect(
      page.locator('meta[name="robots"][content="noindex"]'),
    ).toHaveCount(0)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${baseURL}/privacy`,
    )
    await page.goto('/terms?from=%2F')
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${baseURL}/terms`,
    )
  })
})
