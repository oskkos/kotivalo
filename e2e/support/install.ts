// Installing Kotivalo in Playwright (openspec: installable-app). A test plays
// a device by its user agent (`test.use({ userAgent: USER_AGENTS.iphone })`);
// the browser's install dialog, `appinstalled` and running installed are
// stubbed before the page loads, because headless Chromium has none of them.
import type { Page } from '@playwright/test'

export const USER_AGENTS = {
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  facebookIphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/480.0.0.0.0;FBBV/1;FBDV/iPhone15,2]',
  chromeAndroid:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  firefoxAndroid:
    'Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0',
  chromeWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  firefoxWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0',
}

/**
 * The browser fires `beforeinstallprompt` once the page has loaded; its
 * `prompt()` answers `outcome`, and `accepted` fires `appinstalled`. The
 * calls are counted for `promptCalls`.
 */
export async function stubInstallPrompt(
  page: Page,
  outcome: 'accepted' | 'dismissed' = 'accepted',
): Promise<void> {
  await page.addInitScript((answer) => {
    const w = window as unknown as { __testPromptCalls: number }
    w.__testPromptCalls = 0
    window.addEventListener('load', () => {
      const event = new Event('beforeinstallprompt', { cancelable: true })
      Object.assign(event, {
        prompt: () => {
          w.__testPromptCalls += 1
          if (answer === 'accepted') {
            setTimeout(() => window.dispatchEvent(new Event('appinstalled')), 0)
          }
          return Promise.resolve()
        },
        userChoice: Promise.resolve({ outcome: answer }),
      })
      window.dispatchEvent(event)
    })
  }, outcome)
}

/** How many times the stubbed install dialog was opened. */
export function promptCalls(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      (window as unknown as { __testPromptCalls: number }).__testPromptCalls,
  )
}

/** Kotivalo runs installed: the display mode is `standalone`. */
export async function runInstalled(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window)
    window.matchMedia = (query: string) => {
      const list = original(query)
      if (query.includes('display-mode: standalone')) {
        Object.defineProperty(list, 'matches', { value: true })
      }
      return list
    }
  })
}

/** Remembers on this device that the install card was dismissed on `day`. */
export async function dismissInstallCard(
  page: Page,
  day: string,
): Promise<void> {
  await page.evaluate((date) => {
    localStorage.setItem('kotivalo.installCardDismissed', date)
  }, day)
}
