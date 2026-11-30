import { expect, test, type Locator, type Page } from '@playwright/test'
import { addFlat, card } from './support/flats'
import { signIn, uniqueEmail, waitForHydration } from './support/sign-in'

// The colours of the spec (openspec: appearance), as the browser reports them.
const DARK_PAGE = 'rgb(26, 16, 36)' // #1A1024
const DARK_CARD = 'rgb(43, 27, 61)' // #2B1B3D
const CREAM = 'rgb(255, 247, 234)' // #FFF7EA
const WHITE = 'rgb(255, 255, 255)'

const flat = {
  streetAddress: 'Kuusikuja 3 B 12',
  postcode: '33100',
  city: 'Tampere',
  rooms: '2',
  floorArea: '48,5',
}

const colorOf = (page: Page, selector: string, property: string) =>
  page
    .locator(selector)
    .first()
    .evaluate(
      (element, name) => getComputedStyle(element).getPropertyValue(name),
      property,
    )

// The flat card: the box inside the link of the list item.
const cardBackground = (item: Locator) =>
  item
    .getByRole('link')
    .locator(':scope > div')
    .evaluate((element) => getComputedStyle(element).backgroundColor)

const pageBackground = (page: Page) => colorOf(page, 'body', 'background-color')

test.describe("Following the device's dark mode", () => {
  test.describe('on a device in dark mode', () => {
    test.use({ colorScheme: 'dark' })

    test('A phone in dark mode gets the dark scheme', async ({ page }) => {
      await signIn(page, uniqueEmail('tumma'), 'Annika')
      await addFlat(page, flat)

      expect(await pageBackground(page)).toBe(DARK_PAGE)
      const item = card(page, flat.streetAddress)
      await expect(item).toBeVisible()
      expect(await cardBackground(item)).toBe(DARK_CARD)
      expect(await colorOf(page, 'body', 'color')).toBe(CREAM)
    })

    test('The sign-in page follows the device', async ({ page }) => {
      await page.goto('/sign-in')
      expect(await pageBackground(page)).toBe(DARK_PAGE)
    })
  })

  test.describe('on a device in light mode', () => {
    test.use({ colorScheme: 'light' })

    test('A phone in light mode keeps the light scheme', async ({ page }) => {
      await signIn(page, uniqueEmail('vaalea'), 'Annika')
      await addFlat(page, flat)

      expect(await pageBackground(page)).toBe(CREAM)
      const item = card(page, flat.streetAddress)
      await expect(item).toBeVisible()
      expect(await cardBackground(item)).toBe(WHITE)
    })
  })
})

test.describe('No flash of the wrong colour scheme', () => {
  test.describe('with JavaScript turned off', () => {
    test.use({ javaScriptEnabled: false, locale: 'fi-FI' })

    test('A chosen dark scheme is rendered by the server', async ({
      page,
      context,
      baseURL,
    }) => {
      // The cookie is what the server reads; it is rendered with no script.
      await context.addCookies([
        { name: 'kotivalo_color_scheme', value: 'dark', url: baseURL ?? '' },
      ])
      await page.goto('/sign-in')

      await expect(page.locator('html')).toHaveAttribute(
        'data-color-scheme',
        'dark',
      )
      expect(await pageBackground(page)).toBe(DARK_PAGE)
    })
  })

  test.describe('on a device in dark mode', () => {
    test.use({ colorScheme: 'dark', locale: 'fi-FI' })

    test("The device's choice is applied before the first paint", async ({
      page,
    }) => {
      // The app's bundle never loads: only the inline script at the top of
      // the page can have marked the scheme.
      await page.route('**/assets/**/*.js', (route) => route.abort())
      await page.route('**/assets/*.js', (route) => route.abort())
      await page.goto('/sign-in')

      await expect(page.locator('html')).toHaveAttribute(
        'data-color-scheme',
        'dark',
      )
      expect(await pageBackground(page)).toBe(DARK_PAGE)
    })
  })
})

test.describe('The offline page and the browser bar follow the scheme', () => {
  test.describe('on a device in dark mode', () => {
    test.use({ colorScheme: 'dark', locale: 'fi-FI' })

    test('The offline page on a device in dark mode', async ({ page }) => {
      await page.goto('/offline')

      expect(await pageBackground(page)).toBe(DARK_PAGE)
      expect(await colorOf(page, 'h1', 'color')).toBe(CREAM)
    })

    test('The offline page with the light appearance on a dark device', async ({
      page,
      context,
      baseURL,
    }) => {
      await context.addCookies([
        { name: 'kotivalo_color_scheme', value: 'light', url: baseURL ?? '' },
      ])
      await page.goto('/offline')

      expect(await pageBackground(page)).toBe(CREAM)
    })
  })

  test.describe('in the app', () => {
    test.use({ locale: 'fi-FI' })

    const themeColors = (page: Page) =>
      page.locator('meta[name="theme-color"]').evaluateAll((metas) =>
        metas.map((meta) => ({
          content: meta.getAttribute('content'),
          media: meta.getAttribute('media'),
        })),
      )

    test('theme-color for both schemes', async ({ page }) => {
      await signIn(page, uniqueEmail('teemavari'), 'Annika')
      await waitForHydration(page)

      expect(await themeColors(page)).toEqual([
        { content: '#FFF7EA', media: '(prefers-color-scheme: light)' },
        { content: '#1A1024', media: '(prefers-color-scheme: dark)' },
      ])
    })

    test('theme-color of a chosen scheme', async ({
      page,
      context,
      baseURL,
    }) => {
      await context.addCookies([
        { name: 'kotivalo_color_scheme', value: 'dark', url: baseURL ?? '' },
      ])
      await page.goto('/sign-in')

      expect(await themeColors(page)).toEqual([
        { content: '#1A1024', media: null },
      ])
    })
  })
})
