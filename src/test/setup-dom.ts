import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'

// jsdom's files have no address in memory: Node's own createObjectURL refuses
// them.
URL.createObjectURL = () => 'blob:test'
URL.revokeObjectURL = () => undefined

// The app is in Finnish until a language is chosen; these tests are written in
// English.
beforeEach(() => {
  document.cookie = 'kotivalo_locale=en; path=/'
})

afterEach(() => {
  cleanup()
})
