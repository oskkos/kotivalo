import { expect, test, type Page } from '@playwright/test'
import { checkAccessibility } from './support/axe'
import { addFlat, kuusikuja } from './support/flats'
import {
  USER_AGENTS,
  dismissInstallCard,
  promptCalls,
  runInstalled,
  stubInstallPrompt,
} from './support/install'
import { signIn, uniqueEmail, waitForHydration } from './support/sign-in'

// The installable app (public/manifest.webmanifest, public/sw.js).
test.describe('Installable app', () => {
  test('links a manifest whose icons load', async ({ page, request }) => {
    await page.goto('/sign-in')
    const href = await page.locator('link[rel="manifest"]').getAttribute('href')
    const manifest = await request.get(href ?? '')
    expect(manifest.ok()).toBe(true)

    const { icons } = (await manifest.json()) as { icons: { src: string }[] }
    for (const { src } of [
      ...icons,
      { src: '/icons/apple-touch-icon.png' },
      { src: '/favicon.svg' },
    ]) {
      expect((await request.get(src)).ok(), src).toBe(true)
    }
  })

  test('registers the service worker', async ({ page }) => {
    await page.goto('/sign-in')
    const scope = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready
      return registration.scope
    })
    expect(new URL(scope).pathname).toBe('/')
  })

  test('shows the offline page without a connection', async ({
    page,
    context,
    baseURL,
  }) => {
    // In the language chosen earlier, like the app before sign-in.
    await context.addCookies([
      { name: 'kotivalo_locale', value: 'sv', url: baseURL ?? '' },
    ])
    await page.goto('/sign-in')
    await page.evaluate(() => navigator.serviceWorker.ready)
    // The page must be controlled before the network goes.
    await page.reload()

    await context.setOffline(true)
    await page.goto('/')

    await expect(
      page.getByRole('heading', { name: 'Ingen nätverksanslutning' }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Försök igen' }),
    ).toBeVisible()

    await context.setOffline(false)
    await page.getByRole('button', { name: 'Försök igen' }).click()
    await expect(page).toHaveURL(/\/sign-in$/)
  })
})

test.describe('Screenshots and a description for the install dialog', () => {
  interface Manifest {
    description: string
    lang: string
    screenshots: { src: string; form_factor: string; label: string }[]
  }

  test('The manifest describes the app', async ({ request }) => {
    const response = await request.get('/manifest.webmanifest')
    expect(response.ok()).toBe(true)
    const manifest = (await response.json()) as Manifest

    expect(manifest.description).not.toBe('')
    expect(manifest.lang).toBe('fi')
    for (const formFactor of ['narrow', 'wide']) {
      expect(
        manifest.screenshots.filter((s) => s.form_factor === formFactor).length,
        formFactor,
      ).toBeGreaterThan(0)
    }
    for (const { label } of manifest.screenshots) {
      expect(label).not.toBe('')
    }
  })

  test('The screenshots load', async ({ request }) => {
    const manifest = (await (
      await request.get('/manifest.webmanifest')
    ).json()) as Manifest
    for (const { src } of manifest.screenshots) {
      const response = await request.get(src)
      expect(response.status(), src).toBe(200)
      expect(response.headers()['content-type'], src).toBe('image/png')
    }
  })
})

// Offering to install (openspec: installable-app). Each describe plays a
// device by its user agent; the install dialog is stubbed (support/install.ts).
const installLink = (page: Page) =>
  page.getByRole('button', { name: 'Use Kotivalo as an app' })
const installCard = (page: Page) =>
  page.getByRole('region', { name: 'Kotivalo as an app' })
const instructions = (page: Page) =>
  page.getByRole('dialog', { name: 'Install Kotivalo on an iPhone or iPad' })

async function openSignIn(page: Page) {
  await page.goto('/sign-in')
  await waitForHydration(page)
}

/** A signed-in user with one flat, on the flats list. */
async function withFlat(page: Page) {
  await signIn(page, uniqueEmail('install'))
  await addFlat(page, kuusikuja)
  await waitForHydration(page)
}

test.describe('How Kotivalo can be installed on a device', () => {
  test.describe('Chrome on Android', () => {
    test.use({ userAgent: USER_AGENTS.chromeAndroid })

    test('A kept install prompt', async ({ page }) => {
      // The stub fires the event at `load`, before the app has hydrated.
      await stubInstallPrompt(page)
      await openSignIn(page)
      await expect(installLink(page)).toBeVisible()
    })

    test("Installing with the browser's prompt", async ({ page }) => {
      await stubInstallPrompt(page, 'accepted')
      await openSignIn(page)
      await installLink(page).click()
      await expect(installLink(page)).toBeHidden()
      expect(await promptCalls(page)).toBe(1)
    })

    test('Running installed', async ({ page }) => {
      await runInstalled(page)
      await stubInstallPrompt(page)
      await openSignIn(page)
      await expect(
        page.getByRole('button', { name: 'Send code' }),
      ).toBeVisible()
      await expect(installLink(page)).toBeHidden()
    })
  })
})

test.describe('Offering to install on the sign-in page', () => {
  test.describe('Chrome on Android', () => {
    test.use({ userAgent: USER_AGENTS.chromeAndroid })

    test('The link with an install prompt', async ({ page }) => {
      await stubInstallPrompt(page, 'dismissed')
      await openSignIn(page)
      await installLink(page).click()
      await expect.poll(() => promptCalls(page)).toBe(1)
    })

    test('No link when installed', async ({ page }) => {
      await runInstalled(page)
      await stubInstallPrompt(page)
      await openSignIn(page)
      await expect(
        page.getByRole('button', { name: 'Send code' }),
      ).toBeVisible()
      await expect(installLink(page)).toBeHidden()
    })
  })

  test.describe('an iPhone', () => {
    test.use({ userAgent: USER_AGENTS.iphone })

    test('The link on an iPhone', async ({ page }) => {
      await openSignIn(page)
      await installLink(page).click()
      await expect(instructions(page)).toBeVisible()
    })
  })

  test.describe('Firefox on Windows', () => {
    test.use({ userAgent: USER_AGENTS.firefoxWindows })

    test('No link on a computer', async ({ page }) => {
      await openSignIn(page)
      await expect(
        page.getByRole('button', { name: 'Send code' }),
      ).toBeVisible()
      await expect(installLink(page)).toBeHidden()
    })
  })
})

test.describe('The install card on the flats list', () => {
  test.describe('Chrome on Android', () => {
    test.use({ userAgent: USER_AGENTS.chromeAndroid })

    test('The card after the first flat', async ({ page }) => {
      await stubInstallPrompt(page)
      await withFlat(page)
      const card = installCard(page)
      await expect(card).toBeVisible()
      await expect(card.getByRole('button', { name: 'Install' })).toBeVisible()
      // After the flat, not above it.
      const flat = page.getByRole('link', { name: /Kuusikuja 3 B 12/ })
      const flatBox = await flat.boundingBox()
      const cardBox = await card.boundingBox()
      expect(cardBox?.y).toBeGreaterThan(flatBox?.y ?? Infinity)
    })

    test('No card on an empty list', async ({ page }) => {
      await stubInstallPrompt(page)
      await signIn(page, uniqueEmail('install'))
      await waitForHydration(page)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(installCard(page)).toBeHidden()
    })

    test('Accepting the install hides the card', async ({ page }) => {
      await stubInstallPrompt(page, 'accepted')
      await withFlat(page)
      await installCard(page).getByRole('button', { name: 'Install' }).click()
      await expect(installCard(page)).toBeHidden()
    })

    test('No card when installed', async ({ page }) => {
      await runInstalled(page)
      await stubInstallPrompt(page)
      await withFlat(page)
      await expect(page.getByText('Kuusikuja 3 B 12')).toBeVisible()
      await expect(installCard(page)).toBeHidden()
    })
  })

  test.describe('Firefox on Windows', () => {
    test.use({ userAgent: USER_AGENTS.firefoxWindows })

    test('The card on a computer', async ({ page }, testInfo) => {
      await withFlat(page)
      const card = installCard(page)
      await expect(
        card.getByRole('img', {
          name: 'QR code that opens Kotivalo on your phone',
        }),
      ).toBeVisible()
      await expect(card).toContainText("Scan the code with your phone's camera")
      await expect(card.getByRole('button', { name: 'Install' })).toHaveCount(0)
      await checkAccessibility(
        page,
        testInfo,
        'flats list with the install card',
      )
    })

    test('Dismissing the card', async ({ page }) => {
      await page.clock.setFixedTime(new Date('2026-12-14T12:00:00+02:00'))
      await withFlat(page)
      await installCard(page).getByRole('button', { name: 'Not now' }).click()
      await expect(installCard(page)).toBeHidden()
      await page.reload()
      await waitForHydration(page)
      await expect(page.getByText('Kuusikuja 3 B 12')).toBeVisible()
      await expect(installCard(page)).toBeHidden()
    })

    test('The card comes back after 28 days', async ({ page }) => {
      await withFlat(page)
      await dismissInstallCard(page, '2026-12-14')
      await page.clock.setFixedTime(new Date('2027-01-10T12:00:00+02:00'))
      await page.reload()
      await waitForHydration(page)
      await expect(page.getByText('Kuusikuja 3 B 12')).toBeVisible()
      await expect(installCard(page)).toBeHidden()

      await page.clock.setFixedTime(new Date('2027-01-11T12:00:00+02:00'))
      await page.reload()
      await expect(installCard(page)).toBeVisible()
    })
  })

  test.describe('an iPhone', () => {
    test.use({ userAgent: USER_AGENTS.iphone })

    test('The card on an iPhone', async ({ page }) => {
      await withFlat(page)
      await installCard(page)
        .getByRole('button', { name: 'Show instructions' })
        .click()
      await expect(instructions(page)).toBeVisible()
    })
  })
})
