import { describe, expect, test } from 'vitest'
import { overwriteGetLocale } from '#/paraglide/runtime.js'
import { FLAT_PAGES, menuPlace } from './flat-pages'

overwriteGetLocale(() => 'fi')

describe("A flat's pages in a menu on wide screens", () => {
  test('the pages are in the order of the menu', () => {
    expect(FLAT_PAGES.map((page) => page.label())).toEqual([
      'Asunnon tiedot',
      'Vuokrasuhde',
      'Vuokranmaksut',
      'Kirjaukset',
      'Tulot ja kulut',
      'Vastikkeet',
      'Käyttömaksut',
      'Dokumentit',
      'Omistus ja jakaminen',
    ])
  })

  test('a page opened from another is under that page', () => {
    const flat = '/_authed/properties/$propertyId'
    expect(menuPlace(`${flat}/transactions/$transactionId/`)).toBe(
      'transactions',
    )
    expect(menuPlace(`${flat}/charges`)).toBe('amounts')
    expect(menuPlace(`${flat}/changes`)).toBe('none')
  })

  test('a form and a page that is not a flat’s have no menu', () => {
    expect(menuPlace('/_authed/properties/$propertyId/edit')).toBeUndefined()
    expect(menuPlace('/_authed/statistics')).toBeUndefined()
  })
})
