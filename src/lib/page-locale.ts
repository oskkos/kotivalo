import { defineCustomClientStrategy, isLocale } from '#/paraglide/runtime.js'

/**
 * The browser takes the language from the page the server rendered
 * (`<html lang>`) instead of working it out again: `navigator.languages` can
 * differ from the `Accept-Language` header the server read, and React then
 * finds other text than it expects (hydration error #418). It is the
 * strategy `custom-page` in project.inlang/paraglide.config.ts, after the
 * cookie; the server has no such strategy and skips it.
 *
 * Called before anything renders (src/router.tsx).
 */
export function definePageLocale(): void {
  defineCustomClientStrategy('custom-page', {
    getLocale: () => {
      const lang = document.documentElement.lang
      return isLocale(lang) ? lang : undefined
    },
    // The cookie keeps a choice; the page reloads in the new language.
    setLocale: () => undefined,
  })
}
