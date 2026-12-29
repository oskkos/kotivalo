import { describe, expect, test } from 'vitest'
import { leaseName } from './lease'

describe('Attaching the lease on the new tenant form', () => {
  test("The lease's name is cut to 100 characters", () => {
    const name = leaseName(`  ${'a'.repeat(95)}  `)
    expect(name).toHaveLength(100)
    expect(name).toBe(`Vuokrasopimus ${'a'.repeat(86)}`)
  })

  test('A short name is kept whole', () => {
    expect(leaseName(' Aino Koski ')).toBe('Vuokrasopimus Aino Koski')
  })
})
