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
})
