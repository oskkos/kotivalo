import { afterEach, describe, expect, it, vi } from 'vitest'
import { readDismissal } from './dismissal'

function stored(value: string | null): void {
  vi.stubGlobal('localStorage', { getItem: () => value })
}

describe('The install card on the flats list', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reads the stored dismissal day', () => {
    stored('2026-12-14')
    expect(readDismissal()).toBe('2026-12-14')
  })

  it('counts a stored value that is not a day as not dismissed', () => {
    for (const value of ['garbage', '', '2026-12-14T10:00', '+010000-01']) {
      stored(value)
      expect(readDismissal()).toBeUndefined()
    }
  })

  it('counts nothing stored as not dismissed', () => {
    stored(null)
    expect(readDismissal()).toBeUndefined()
  })
})
