import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { describe, expect, test } from 'vitest'

interface Observability {
  issues?: { enabled?: boolean }
}

interface WranglerConfig {
  observability?: Observability
  triggers?: { crons?: string[] }
  env: {
    production: {
      vars: Record<string, string>
      observability?: Observability
      triggers?: { crons?: string[] }
    }
  }
}

/** A Wrangler config, read with TypeScript's JSON-with-comments parser. */
function wranglerConfig(file = 'wrangler.jsonc'): WranglerConfig {
  const text = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
  const parsed: { config?: unknown; error?: ts.Diagnostic } =
    ts.parseConfigFileTextToJson(file, text)
  if (parsed.error) {
    throw new Error(
      ts.flattenDiagnosticMessageText(parsed.error.messageText, '\n'),
    )
  }
  return parsed.config as WranglerConfig
}

describe('Test inbox for end-to-end tests', () => {
  // The test inbox and x-test-client-ip are open only while capturing.
  test('Production does not capture emails', () => {
    expect(wranglerConfig().env.production.vars.EMAIL_TRANSPORT).toBe('resend')
  })
})

describe('Workers Issues', () => {
  // A deploy whose config leaves Issues out turns them off, also when they
  // were turned on in the dashboard.
  test.each(['wrangler.jsonc', 'wrangler.backup.jsonc'])(
    '%s keeps Issues on in production',
    (file) => {
      const config = wranglerConfig(file)
      const observability =
        config.env.production.observability ?? config.observability
      expect(observability?.issues?.enabled).toBe(true)
    },
  )
})

describe('Sign-in data is kept only as long as it is needed', () => {
  // Triggers aren't inherited by an environment: without its own, the
  // deployed Worker never runs the cleanup.
  test('Production runs the daily cleanup', () => {
    expect(wranglerConfig().env.production.triggers?.crons).toEqual([
      '0 3 * * *',
    ])
  })
})
