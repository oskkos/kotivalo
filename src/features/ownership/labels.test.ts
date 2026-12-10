import { describe, expect, test } from 'vitest'
import { splitText } from './labels'

describe('Showing a flat’s ownership history', () => {
  test('An owner’s name and share stay together on a line', () => {
    const text = splitText(
      [
        { userId: 'jussi', share: 5000 },
        { userId: 'me', share: 5000 },
      ],
      { jussi: 'Jussi Laine', me: 'Annika' },
      'me',
    )
    // The parts are joined with ordinary spaces and a dot, so the line can
    // break between owners; inside a part there is nothing to break at.
    for (const part of text.split(' · ')) {
      expect(part).not.toMatch(/ /)
      expect(part.includes('\u00a0')).toBe(true)
    }
    expect(text.split(' · ')).toHaveLength(2)
  })
})
