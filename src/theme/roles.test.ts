import { describe, expect, test } from 'vitest'
import { roles } from './roles'
import { themeFor } from './theme'

describe('Palette roles as CSS variables', () => {
  test('each one is the variable the theme writes for it', () => {
    const palette = (
      themeFor('fi') as unknown as {
        vars: { palette: Record<string, Record<string, string>> }
      }
    ).vars.palette
    for (const [group, values] of Object.entries(roles)) {
      const themeGroup = palette[group]
      for (const [name, variable] of Object.entries(values)) {
        // MUI adds the light value as a fallback: `var(--x, #fff)`.
        const written = themeGroup[name]
        expect(written.startsWith(variable.slice(0, -1))).toBe(true)
      }
    }
  })
})
