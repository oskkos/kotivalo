import { describe, expect, test } from 'vitest'
import { CHANGE_KINDS } from './kinds'
import { changeText } from './texts'

describe('How a change reads', () => {
  test('every kind has a text, and no text is left without a kind', () => {
    expect(Object.keys(changeText).sort()).toEqual(
      Object.keys(CHANGE_KINDS).sort(),
    )
    for (const text of Object.values(changeText)) {
      expect(text()).not.toBe('')
    }
  })

  test('every kind follows the locale it is given, not the request locale', () => {
    // The request's language is Finnish (the base locale); a text that
    // ignored its options would come out Finnish for a Swedish reader.
    // Compared as kind-to-text maps, so a failure names the kind.
    const texts = (locale?: 'fi' | 'sv' | 'en') =>
      Object.entries(changeText).map(([kind, text]) => [
        kind,
        text(locale && { locale }),
      ])
    const finnish = texts('fi')
    expect(texts()).toEqual(finnish)
    for (const locale of ['sv', 'en'] as const) {
      const same = texts(locale).filter(
        ([kind, text]) => finnish.find(([k]) => k === kind)?.[1] === text,
      )
      expect(same).toEqual([])
    }
  })
})
