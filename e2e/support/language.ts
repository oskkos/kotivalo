// The language of a browser before sign-in. The app doesn't use the browser
// language: it is in Finnish until one is chosen, which the cookie keeps.
// Playwright's configuration gives every test ENGLISH; a file or a context in
// another language uses `test.use(FINNISH)` or `browser.newContext(FINNISH)`.

export type Language = 'fi' | 'sv' | 'en'

/** A browser with nothing saved but the chosen language. */
export function chosenLanguage(language: Language) {
  return {
    cookies: [
      {
        name: 'kotivalo_locale',
        value: language,
        domain: 'localhost',
        path: '/',
        expires: -1,
        httpOnly: false,
        secure: false,
        sameSite: 'Lax' as const,
      },
    ],
    origins: [],
  }
}

/** A browser where no language is chosen, and nothing else is saved. */
export const NOTHING_SAVED = { cookies: [], origins: [] }

/** In Finnish as a new visitor is: no language chosen. */
export const FINNISH = { locale: 'fi-FI', storageState: NOTHING_SAVED }
export const SWEDISH = {
  locale: 'sv-FI',
  storageState: chosenLanguage('sv'),
}
export const ENGLISH = {
  locale: 'en-US',
  storageState: chosenLanguage('en'),
}
