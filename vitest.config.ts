import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import viteReact from '@vitejs/plugin-react'
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { paraglideVitePlugin } from '@inlang/paraglide-js'

// Three projects, chosen by file name:
//   *.test.ts         unit: pure functions, in Node
//   *.test.tsx        component: React components, in jsdom
//   *.server.test.ts  workers: server code in the Workers runtime (Miniflare),
//                     with the bindings from wrangler.jsonc
//
// The app's vite.config.ts is not reused: its Cloudflare and TanStack Start
// plugins build the app, they don't belong in a test run. Paraglide is added
// so tests always see the current messages.
// The D1 migrations, read in Node and applied inside the Workers runtime by
// src/test/apply-migrations.server.ts before each Workers test file.
const d1Migrations = await readD1Migrations('./migrations')

export default defineConfig({
  resolve: { tsconfigPaths: true },
  // `pnpm check:changed` has compiled the messages already, and ESLint and tsc
  // read them while the tests run: don't rewrite them then.
  plugins: process.env.PARAGLIDE_COMPILED
    ? []
    : [paraglideVitePlugin({ project: './project.inlang' })],
  test: {
    // `pnpm test:coverage`: one report over all three projects. Istanbul, not
    // V8: the Workers project runs in workerd, which has no `node:inspector`.
    coverage: {
      provider: 'istanbul',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/test/**',
        'src/paraglide/**',
        'src/routeTree.gen.ts',
      ],
      reporter: ['text-summary', 'html', 'json-summary'],
      reportsDirectory: './coverage',
      // A floor just under the level of December 2026 (80.3, 81.8, 75.9 and
      // 80.0 %), so coverage can't slide unnoticed. Raise it as coverage
      // grows; lower it only with a reason.
      thresholds: { statements: 79, branches: 80, functions: 74, lines: 79 },
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: [
            'src/**/*.test.ts',
            'scripts/**/*.test.ts',
            'docs/guide/lib/**/*.test.ts',
          ],
          exclude: ['src/**/*.server.test.ts', 'scripts/**/*.server.test.ts'],
          environment: 'node',
        },
      },
      {
        extends: true,
        plugins: [viteReact()],
        test: {
          name: 'component',
          include: ['src/**/*.test.tsx'],
          environment: 'jsdom',
          setupFiles: ['./src/test/setup-dom.ts'],
        },
      },
      {
        extends: true,
        plugins: [
          cloudflareTest({
            main: './src/test/worker-entry.ts',
            wrangler: { configPath: './wrangler.jsonc' },
          }),
        ],
        resolve: {
          alias: {
            // Needs build-time entries; see the stub.
            '@tanstack/react-start/server': fileURLToPath(
              new URL('./src/test/tanstack-start-server.ts', import.meta.url),
            ),
          },
        },
        test: {
          name: 'workers',
          include: ['src/**/*.server.test.ts', 'scripts/**/*.server.test.ts'],
          setupFiles: ['./src/test/apply-migrations.server.ts'],
          provide: { d1Migrations },
        },
      },
    ],
  },
})
