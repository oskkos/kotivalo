import {
  expect,
  test,
  type BrowserContext,
  type Locator,
  type Page,
  type Request,
} from '@playwright/test'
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

/** Chooses an appearance on the account page (in Finnish). */
async function chooseAppearance(
  page: Page,
  name: 'Laitteen mukaan' | 'Vaalea' | 'Tumma',
) {
  await page.goto('/account')
  await waitForHydration(page)
  const button = page
    .getByRole('group', { name: 'Ulkoasu' })
    .getByRole('button', { name })
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
}

const schemeCookie = async (context: BrowserContext) =>
  (await context.cookies()).find((c) => c.name === 'kotivalo_color_scheme')
    ?.value

const pageBackground = (page: Page) => colorOf(page, 'body', 'background-color')

const themeColors = (page: Page) =>
  page.locator('meta[name="theme-color"]').evaluateAll((metas) =>
    metas.map((meta) => ({
      content: meta.getAttribute('content'),
      media: meta.getAttribute('media'),
    })),
  )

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
  test.describe('in Finnish', () => {
    test.use({ locale: 'fi-FI' })

    test('A chosen dark scheme is rendered by the server', async ({
      page,
      context,
      browser,
    }) => {
      await signIn(page, uniqueEmail('palvelin'), 'Annika')
      await chooseAppearance(page, 'Tumma')

      // The same session with JavaScript turned off: only the server's HTML.
      const noScript = await browser.newContext({
        storageState: await context.storageState(),
        javaScriptEnabled: false,
      })
      const plain = await noScript.newPage()
      await plain.goto('/')

      await expect(plain.locator('html')).toHaveAttribute(
        'data-color-scheme',
        'dark',
      )
      expect(await pageBackground(plain)).toBe(DARK_PAGE)
      await noScript.close()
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

    test('theme-color for both schemes', async ({ page }) => {
      await signIn(page, uniqueEmail('teemavari'), 'Annika')
      await waitForHydration(page)

      expect(await themeColors(page)).toEqual([
        { content: '#FFF7EA', media: '(prefers-color-scheme: light)' },
        { content: '#1A1024', media: '(prefers-color-scheme: dark)' },
      ])
    })

    test('theme-color of a chosen scheme', async ({ page }) => {
      await signIn(page, uniqueEmail('teemavalinta'), 'Annika')
      await chooseAppearance(page, 'Tumma')

      await page.goto('/')

      expect(await themeColors(page)).toEqual([
        { content: '#1A1024', media: null },
      ])
    })
  })
})

test.describe('Choosing the appearance', () => {
  test.describe('on a device in light mode', () => {
    test.use({ colorScheme: 'light', locale: 'fi-FI' })

    test('Choosing dark on a light device', async ({ page, context }) => {
      await signIn(page, uniqueEmail('tummaksi'), 'Annika')
      await page.goto('/account')
      await waitForHydration(page)
      // Gone if the page reloads.
      await page.evaluate(() => {
        Object.assign(window, { stillThisPage: true })
      })

      await page
        .getByRole('group', { name: 'Ulkoasu' })
        .getByRole('button', { name: 'Tumma' })
        .click()

      await expect(page.locator('html')).toHaveAttribute(
        'data-color-scheme',
        'dark',
      )
      await expect.poll(() => pageBackground(page)).toBe(DARK_PAGE)
      expect(await page.evaluate(() => 'stillThisPage' in window)).toBe(true)
      expect(await schemeCookie(context)).toBe('dark')

      // Stored on the account: a fresh load shows it chosen.
      await page.reload()
      await expect(
        page
          .getByRole('group', { name: 'Ulkoasu' })
          .getByRole('button', { name: 'Tumma' }),
      ).toHaveAttribute('aria-pressed', 'true')
    })

    test('The appearance follows the user to another device', async ({
      page,
      browser,
    }) => {
      const email = uniqueEmail('toinen')
      await signIn(page, email, 'Annika')
      await chooseAppearance(page, 'Tumma')

      // Another device in light mode, signed in afresh.
      const other = await browser.newContext({
        colorScheme: 'light',
        locale: 'fi-FI',
      })
      const otherPage = await other.newPage()
      await signIn(otherPage, email)

      await expect(otherPage.locator('html')).toHaveAttribute(
        'data-color-scheme',
        'dark',
      )
      await expect.poll(() => pageBackground(otherPage)).toBe(DARK_PAGE)
      expect(await schemeCookie(other)).toBe('dark')
      await other.close()
    })

    test("Back to the device's choice", async ({ page }) => {
      await signIn(page, uniqueEmail('takaisin'), 'Annika')
      await chooseAppearance(page, 'Tumma')
      await expect.poll(() => pageBackground(page)).toBe(DARK_PAGE)

      await page
        .getByRole('group', { name: 'Ulkoasu' })
        .getByRole('button', { name: 'Laitteen mukaan' })
        .click()

      await expect.poll(() => pageBackground(page)).toBe(CREAM)
      await page.reload()
      await expect(
        page
          .getByRole('group', { name: 'Ulkoasu' })
          .getByRole('button', { name: 'Laitteen mukaan' }),
      ).toHaveAttribute('aria-pressed', 'true')
    })

    test('Only the three appearances are stored', async ({ page, context }) => {
      await signIn(page, uniqueEmail('seepia'), 'Annika')
      await page.goto('/account')
      await waitForHydration(page)
      const before = await schemeCookie(context)
      // The page's own call is held back and sent again with another value.
      let hold: (request: Request) => void = () => undefined
      const call = new Promise<Request>((resolve) => {
        hold = resolve
      })
      let held = false
      await page.route('**/_serverFn/**', async (route) => {
        if (!held && route.request().method() === 'POST') {
          held = true
          hold(route.request())
          await route.abort()
          return
        }
        await route.continue()
      })
      await page
        .getByRole('group', { name: 'Ulkoasu' })
        .getByRole('button', { name: 'Tumma' })
        .click()
      const request = await call
      const body = request.postData() ?? ''
      expect(body).toContain('"dark"')
      const send = async (data: string) =>
        page.request.post(request.url(), {
          headers: {
            'content-type':
              (await request.allHeaders())['content-type'] ??
              'application/json',
            'sec-fetch-site': 'same-origin',
          },
          data,
        })

      // A server function answers 200 with the thrown error serialised.
      const refused = await send(body.replace('"dark"', '"sepia"'))
      expect(await refused.text()).toContain('invalid_value')
      expect(await schemeCookie(context)).toBe(before)
      await page.unroute('**/_serverFn/**')
      await page.reload()
      await expect(
        page
          .getByRole('group', { name: 'Ulkoasu' })
          .getByRole('button', { name: 'Laitteen mukaan' }),
      ).toHaveAttribute('aria-pressed', 'true')

      // The same call with a real appearance goes through.
      const accepted = await send(body)
      expect(await accepted.text()).not.toContain('$TSR/Error')
      expect(await schemeCookie(context)).toBe('dark')
    })
  })

  test.describe('on a device in dark mode', () => {
    test.use({ colorScheme: 'dark', locale: 'fi-FI' })

    test('Choosing light on a dark device', async ({ page }) => {
      await signIn(page, uniqueEmail('vaaleaksi'), 'Annika')
      await chooseAppearance(page, 'Vaalea')

      await expect.poll(() => pageBackground(page)).toBe(CREAM)
      await page.goto('/')
      expect(await pageBackground(page)).toBe(CREAM)
    })

    test("Back to the device's choice on a dark device", async ({ page }) => {
      await signIn(page, uniqueEmail('takaisintumma'), 'Annika')
      await chooseAppearance(page, 'Vaalea')
      await expect.poll(() => pageBackground(page)).toBe(CREAM)

      await page
        .getByRole('group', { name: 'Ulkoasu' })
        .getByRole('button', { name: 'Laitteen mukaan' })
        .click()

      await expect.poll(() => pageBackground(page)).toBe(DARK_PAGE)
      // Still dark after a client navigation through the bottom bar.
      await page
        .getByRole('navigation', { name: 'Päänavigaatio' })
        .getByRole('link', { name: 'Asunnot' })
        .click()
      await expect(page).toHaveURL(/\/$/)
      await expect.poll(() => pageBackground(page)).toBe(DARK_PAGE)
    })

    test("Back to the device's choice after a reload on a dark device", async ({
      page,
    }) => {
      await signIn(page, uniqueEmail('takaisinlataus'), 'Annika')
      await chooseAppearance(page, 'Tumma')
      await page.reload()
      await waitForHydration(page)

      await page
        .getByRole('group', { name: 'Ulkoasu' })
        .getByRole('button', { name: 'Laitteen mukaan' })
        .click()

      await expect.poll(() => pageBackground(page)).toBe(DARK_PAGE)
      await page
        .getByRole('navigation', { name: 'Päänavigaatio' })
        .getByRole('link', { name: 'Asunnot' })
        .click()
      await expect(page).toHaveURL(/\/$/)
      await expect.poll(() => pageBackground(page)).toBe(DARK_PAGE)
      await expect
        .poll(() => themeColors(page))
        .toEqual([
          { content: '#FFF7EA', media: '(prefers-color-scheme: light)' },
          { content: '#1A1024', media: '(prefers-color-scheme: dark)' },
        ])
    })
  })
})
