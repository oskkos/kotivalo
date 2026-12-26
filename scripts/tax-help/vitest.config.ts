// `pnpm tax-help:evaluate`: runs scripts/tax-help/evaluate.ts in Node through
// Vitest, which resolves the app's `#/` imports. Not part of `pnpm test`.
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ['scripts/tax-help/evaluate.ts'],
    environment: 'node',
    testTimeout: 30 * 60_000,
    hookTimeout: 60_000,
  },
})
