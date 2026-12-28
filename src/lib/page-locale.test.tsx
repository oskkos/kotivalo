import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getLocale } from '#/paraglide/runtime.js'
import { definePageLocale } from './page-locale'

describe('the language in the browser', () => {
  // No language chosen.
  beforeEach(() => {
    document.cookie = 'kotivalo_locale=; max-age=0; path=/'
  })

  afterEach(() => {
    document.documentElement.lang = ''
    vi.restoreAllMocks()
  })

  function browserLanguage(language: string) {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue([language])
  }

  it("is the page's, not the browser's own", () => {
    definePageLocale()
    browserLanguage('en-US')
    document.documentElement.lang = 'fi'
    expect(getLocale()).toBe('fi')
  })

  it("is Finnish when the page's is not one of the app's", () => {
    definePageLocale()
    browserLanguage('sv-FI')
    document.documentElement.lang = 'de'
    expect(getLocale()).toBe('fi')
  })
})
