import { describe, expect, test } from 'vitest'
import { documentLine, kindLabel } from './kinds'

const lease = (name: string) => ({
  name,
  kind: 'lease' as const,
  date: '2025-03-01',
  size: 3_400_000,
})

describe('The documents page', () => {
  test('A document named as its kind', () => {
    const kind = kindLabel.lease()
    expect(documentLine(lease(kind))).not.toContain(kind)
    expect(documentLine(lease(kind))).toHaveLength(2)
    // Case and spaces around the name don't matter.
    expect(documentLine(lease(`  ${kind.toUpperCase()} `))).toHaveLength(2)
    expect(documentLine(lease(kind.toLowerCase()))).toHaveLength(2)
    // A longer name, or another kind's name, keeps the kind.
    expect(documentLine(lease(`${kind} Aino Koski`))[0]).toBe(kind)
    expect(documentLine(lease(kindLabel.minutes()))[0]).toBe(kind)
  })
})
