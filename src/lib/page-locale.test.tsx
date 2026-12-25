import { afterEach, describe, expect, it, vi } from 'vitest'
import { getLocale } from '#/paraglide/runtime.js'
import { definePageLocale } from './page-locale'

describe('the language in the browser', () => {
  afterEach(() => {
    document.documentElement.lang = ''
    document.cookie = 'kotivalo_locale=; max-age=0; path=/'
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

  it("falls back to the browser's when the page's is not one of the app's", () => {
    definePageLocale()
    browserLanguage('sv-FI')
    document.documentElement.lang = 'de'
    expect(getLocale()).toBe('sv')
  })
})
