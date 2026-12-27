import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom's files have no address in memory: Node's own createObjectURL refuses
// them.
URL.createObjectURL = () => 'blob:test'
URL.revokeObjectURL = () => undefined

afterEach(() => {
  cleanup()
})
