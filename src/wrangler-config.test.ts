import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { describe, expect, test } from 'vitest'

interface Observability {
  issues?: { enabled?: boolean }
}

interface Environment {
  name: string
  vars: Record<string, string>
  secrets?: { required?: string[] }
  observability?: Observability
  triggers?: { crons?: string[] }
  routes?: { pattern: string }[]
  workers_dev?: boolean
  preview_urls?: boolean
  d1_databases?: { database_name: string; database_id: string }[]
  r2_buckets?: { bucket_name: string }[]
  ratelimits?: { name: string; simple: { limit: number; period: number } }[]
}

interface WranglerConfig {
  observability?: Observability
  triggers?: { crons?: string[] }
  vars: Record<string, string>
  env: {
    production: Environment
    staging: Environment
    demo: Environment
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

interface ProductionSetup {
  vars: Record<string, string>
  /** The secrets a deploy requires. */
  secrets: string[]
  /** The Finnish privacy notice and terms of use, as their source. */
  privacy: string
  terms: string
}

/**
 * What production's settings still lack for what they turn on: connecting
 * Stripe needs its secrets and product, and opening selling also the legal
 * texts and the seller's details. This is what makes CI fail for a premature
 * setting.
 */
function missingForProduction(setup: ProductionSetup): string[] {
  const { vars, secrets, privacy, terms } = setup
  const missing: string[] = []
  const selling = vars.PLUS_SALES !== 'closed'
  if (selling && vars.PLUS_SALES !== 'open') {
    missing.push('PLUS_SALES open or closed')
  }
  if (vars.PAYMENTS !== 'stripe' && (selling || vars.PAYMENTS !== 'off')) {
    missing.push('PAYMENTS stripe')
  }
  if (vars.PAYMENTS === 'stripe' || selling) {
    // Without the webhook's secret every event is refused.
    for (const name of ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET']) {
      if (!secrets.includes(name)) {
        missing.push(`the secret ${name}`)
      }
    }
    // A product's id, not empty or a placeholder.
    if (!/^prod_[A-Za-z0-9]+$/.test(vars.STRIPE_PRODUCT_ID)) {
      missing.push('STRIPE_PRODUCT_ID')
    }
  }
  if (selling) {
    if (!privacy.includes('Stripe')) {
      missing.push('Stripe in the privacy notice')
    }
    if (!/heading: '[^']*[Mm]yyntiehdot/.test(terms)) {
      missing.push('the terms of sale')
    }
    // Secrets, so a deploy fails without them and they aren't in the repository.
    if (!secrets.includes('SELLER_ADDRESS')) {
      missing.push("the seller's address")
    }
    if (!secrets.includes('SELLER_PHONE')) {
      missing.push("the seller's phone number")
    }
  }
  return missing
}

describe('Test inbox for end-to-end tests', () => {
  // The test inbox and x-test-client-ip are open only while capturing.
  test('Production does not capture emails', () => {
    expect(wranglerConfig().env.production.vars.EMAIL_TRANSPORT).toBe('resend')
  })
})

describe('Push reminders in production', () => {
  // The capture transport and the test hooks it opens must never reach
  // production, and its private key is a secret, never a var.
  test('Production sends push messages', () => {
    expect(wranglerConfig().env.production.vars.PUSH_TRANSPORT).toBe('webpush')
  })

  test('Production has its own public key and no private key in its vars', () => {
    const { vars } = wranglerConfig().env.production
    const local = wranglerConfig().vars
    expect(vars.VAPID_PUBLIC_KEY).toMatch(/^B[A-Za-z0-9_-]{86}$/)
    expect(vars.VAPID_PUBLIC_KEY).not.toBe(local.VAPID_PUBLIC_KEY)
    expect(vars).not.toHaveProperty('VAPID_PRIVATE_KEY')
  })
})

describe('Where AI processing happens', () => {
  // The capture provider answers with fixed readings: it must never run in
  // production. The key is a secret, never a var.
  test('Production reads with Mistral', () => {
    const { vars, secrets } = wranglerConfig().env.production
    expect(vars.AI_PROVIDER).toBe('mistral')
    expect(vars).not.toHaveProperty('MISTRAL_API_KEY')
    expect(secrets?.required).toContain('MISTRAL_API_KEY')
  })

  test('No deployed environment uses the capture provider', () => {
    const { production, staging, demo } = wranglerConfig().env
    expect(production.vars.AI_PROVIDER).not.toBe('capture')
    expect(staging.vars.AI_PROVIDER).not.toBe('capture')
    expect(demo.vars.AI_PROVIDER).not.toBe('capture')
    expect(production.vars.AI_PROVIDER).not.toBe('stored')
  })
})

describe('Where the index figures come from', () => {
  // The fixed table is a committed copy that ages: production and staging
  // read Statistics Finland, and only local runs, tests, CI and the open demo
  // use the table, which makes no outside call.
  test('Production and staging read Statistics Finland', () => {
    const { production, staging } = wranglerConfig().env
    expect(production.vars.INDEX_SOURCE).toBe('statfin')
    expect(staging.vars.INDEX_SOURCE).toBe('statfin')
    expect(production.vars).not.toHaveProperty('STATFIN_URL')
  })

  test('Local runs and the demo use the fixed figures', () => {
    const { vars, env } = wranglerConfig()
    expect(vars.INDEX_SOURCE).toBe('fixed')
    expect(env.demo.vars.INDEX_SOURCE).toBe('fixed')
  })
})

describe('Secrets in production', () => {
  // `wrangler deploy` refuses a deploy when a required secret isn't set.
  // Without the list it deploys fine and the feature breaks silently.
  test('A development value that production lacks is a required secret', () => {
    const { vars, env } = wranglerConfig()
    const { vars: production, secrets } = env.production
    const missing = Object.keys(vars).filter((name) => !(name in production))
    expect(missing).not.toEqual([])
    expect(secrets?.required).toEqual(expect.arrayContaining(missing))
  })

  test('The secrets with no development value are required too', () => {
    expect(wranglerConfig().env.production.secrets?.required).toContain(
      'RESEND_API_KEY',
    )
    expect(
      wranglerConfig('wrangler.backup.jsonc').env.production.secrets?.required,
    ).toEqual(['D1_EXPORT_TOKEN'])
  })
})

describe('The crons of the reminders', () => {
  // The email run at 03:00 UTC and the push run at 10:00 UTC, in both
  // environments: an environment inherits no triggers.
  test('Both environments run the email and push crons', () => {
    const config = wranglerConfig()
    expect(config.triggers?.crons).toEqual(['0 3 * * *', '0 10 * * *'])
    expect(config.env.production.triggers?.crons).toEqual([
      '0 3 * * *',
      '0 10 * * *',
    ])
  })
})

describe('The links of emails sent with no request', () => {
  // A scheduled run has no request to take the app's address from, so the
  // reminders' links use APP_URL: production's must be the app's domain.
  test('Production links to the app’s domain', () => {
    expect(wranglerConfig().env.production.vars.APP_URL).toBe(
      'https://kotivalo.app',
    )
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
    expect(wranglerConfig().env.production.triggers?.crons).toContain(
      '0 3 * * *',
    )
  })
})

describe('Staging shares nothing with production', () => {
  test("Staging uses none of production's bindings", () => {
    const { production, staging } = wranglerConfig().env
    expect(staging.name).toBe('kotivalo-staging')
    expect(staging.name).not.toBe(production.name)
    expect(staging.d1_databases?.[0]?.database_id).toBeTruthy()
    expect(staging.d1_databases?.[0]?.database_id).not.toBe(
      production.d1_databases?.[0]?.database_id,
    )
    expect(staging.d1_databases?.[0]?.database_name).toBe('kotivalo-staging')
    expect(staging.r2_buckets?.[0]?.bucket_name).not.toBe(
      production.r2_buckets?.[0]?.bucket_name,
    )
    expect(staging.routes).toEqual([
      { pattern: 'staging.kotivalo.app', custom_domain: true },
    ])
    expect(staging.vars.VAPID_PUBLIC_KEY).toMatch(/^B[A-Za-z0-9_-]{86}$/)
    expect(staging.vars.VAPID_PUBLIC_KEY).not.toBe(
      production.vars.VAPID_PUBLIC_KEY,
    )
  })

  test('Staging has no address but its own', () => {
    const { staging } = wranglerConfig().env
    expect(staging.workers_dev).toBe(false)
    expect(staging.preview_urls).toBe(false)
  })

  test('Staging keeps its private key and auth secret out of its vars', () => {
    const { staging } = wranglerConfig().env
    expect(staging.vars).not.toHaveProperty('VAPID_PRIVATE_KEY')
    expect(staging.vars).not.toHaveProperty('BETTER_AUTH_SECRET')
    expect(staging.secrets?.required).toEqual([
      'BETTER_AUTH_SECRET',
      'MISTRAL_API_KEY',
      'STRIPE_SECRET_KEY',
      'VAPID_PRIVATE_KEY',
    ])
  })

  test('Staging runs no scheduled jobs', () => {
    const { production, staging } = wranglerConfig().env
    expect(staging.triggers?.crons).toEqual([])
    expect(production.triggers?.crons).toEqual(['0 3 * * *', '0 10 * * *'])
  })

  test('Each environment names itself', () => {
    const config = wranglerConfig()
    expect(config.vars.APP_ENVIRONMENT).toBe('local')
    expect(config.env.staging.vars.APP_ENVIRONMENT).toBe('staging')
    expect(config.env.production.vars.APP_ENVIRONMENT).toBe('production')
  })

  test('Staging keeps Issues on and sends no email', () => {
    const { staging } = wranglerConfig().env
    expect(staging.observability?.issues?.enabled).toBe(true)
    expect(staging.vars.EMAIL_TRANSPORT).toBe('outbox')
    expect(staging.vars.PUSH_TRANSPORT).toBe('webpush')
  })

  test('Production keeps real email and push', () => {
    const { production } = wranglerConfig().env
    expect(production.vars.EMAIL_TRANSPORT).toBe('resend')
    expect(production.vars.PUSH_TRANSPORT).toBe('webpush')
  })
})

describe('Where Kotivalo Plus is sold', () => {
  const read = (path: string) =>
    readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

  test('Selling is closed in production', () => {
    expect(wranglerConfig().env.production.vars.PLUS_SALES).toBe('closed')
  })

  test("Production is connected to Stripe with a product that isn't staging's", () => {
    const { production, staging } = wranglerConfig().env
    expect(production.vars.PAYMENTS).toBe('stripe')
    expect(production.vars.STRIPE_PRODUCT_ID).not.toBe(
      staging.vars.STRIPE_PRODUCT_ID,
    )
  })

  test("Production's settings meet their conditions", () => {
    const { vars, secrets } = wranglerConfig().env.production
    expect(
      missingForProduction({
        vars,
        secrets: secrets?.required ?? [],
        privacy: read('src/features/privacy/content/privacy.fi.ts'),
        terms: read('src/features/privacy/content/terms.fi.ts'),
      }),
    ).toEqual([])
  })

  /** Made-up settings with everything in place for selling. */
  const ready: ProductionSetup = {
    vars: {
      PAYMENTS: 'stripe',
      PLUS_SALES: 'open',
      STRIPE_PRODUCT_ID: 'prod_Fixture1',
    },
    secrets: [
      'SELLER_ADDRESS',
      'SELLER_PHONE',
      'STRIPE_SECRET_KEY',
      'STRIPE_WEBHOOK_SECRET',
    ],
    privacy: 'Maksut hoitaa Stripe.',
    terms: "heading: 'Kotivalo Plussan myyntiehdot'",
  }

  test('The provider can be connected before selling opens', () => {
    expect(
      missingForProduction({
        ...ready,
        vars: { ...ready.vars, PLUS_SALES: 'closed' },
        privacy: '',
        terms: '',
      }),
    ).toEqual([])
  })

  test("Selling can't open in production without the seller's details", () => {
    const without = (...names: string[]) =>
      missingForProduction({
        ...ready,
        secrets: ready.secrets.filter((name) => !names.includes(name)),
      })
    expect(without('SELLER_PHONE')).toEqual(["the seller's phone number"])
    expect(without('SELLER_ADDRESS', 'SELLER_PHONE')).toEqual([
      "the seller's address",
      "the seller's phone number",
    ])
  })

  test('opening asks for the legal texts', () => {
    expect(missingForProduction(ready)).toEqual([])
    expect(missingForProduction({ ...ready, privacy: '', terms: '' })).toEqual([
      'Stripe in the privacy notice',
      'the terms of sale',
    ])
  })

  test('the provider asks for its secrets and product', () => {
    expect(
      missingForProduction({
        ...ready,
        vars: { ...ready.vars, STRIPE_PRODUCT_ID: '' },
        secrets: ['SELLER_ADDRESS', 'SELLER_PHONE'],
      }),
    ).toEqual([
      'the secret STRIPE_SECRET_KEY',
      'the secret STRIPE_WEBHOOK_SECRET',
      'STRIPE_PRODUCT_ID',
    ])
  })

  test.each(['off', 'fake'])('opening needs Stripe, not %s', (PAYMENTS) => {
    expect(
      missingForProduction({
        ...ready,
        vars: { ...ready.vars, PAYMENTS },
      }),
    ).toContain('PAYMENTS stripe')
  })

  test('Local runs use the fake and staging uses Stripe', () => {
    const config = wranglerConfig()
    expect(config.vars.PAYMENTS).toBe('fake')
    expect(config.env.staging.vars.PAYMENTS).toBe('stripe')
  })

  test('Every environment says whether new purchases can start', () => {
    const config = wranglerConfig()
    expect(config.vars.PLUS_SALES).toBe('open')
    expect(config.env.staging.vars.PLUS_SALES).toBe('open')
    expect(config.env.demo.vars.PLUS_SALES).toBe('closed')
  })

  test('Every environment names the product its prices belong to', () => {
    const config = wranglerConfig()
    for (const vars of [
      config.vars,
      config.env.production.vars,
      config.env.staging.vars,
    ]) {
      expect(vars).toHaveProperty('STRIPE_PRODUCT_ID')
    }
  })

  test('Stripe’s secret key is a secret, never a var', () => {
    const config = wranglerConfig()
    for (const vars of [
      config.vars,
      config.env.production.vars,
      config.env.staging.vars,
    ]) {
      expect(vars).not.toHaveProperty('STRIPE_SECRET_KEY')
      expect(vars).not.toHaveProperty('STRIPE_WEBHOOK_SECRET')
    }
  })
})

describe("The seller's details", () => {
  test("The seller's address and phone number aren't in the repository", () => {
    const { production } = wranglerConfig().env
    expect(production.vars).not.toHaveProperty('SELLER_ADDRESS')
    expect(production.vars).not.toHaveProperty('SELLER_PHONE')
    expect(production.secrets?.required).toEqual(
      expect.arrayContaining(['SELLER_ADDRESS', 'SELLER_PHONE']),
    )
  })
})

describe('The demo shares nothing with production', () => {
  test("The demo uses none of the other environments' bindings", () => {
    const { production, staging, demo } = wranglerConfig().env
    expect(demo.name).toBe('kotivalo-demo')
    expect(demo.d1_databases?.[0]?.database_id).toBeTruthy()
    for (const other of [production, staging]) {
      expect(demo.name).not.toBe(other.name)
      expect(demo.d1_databases?.[0]?.database_id).not.toBe(
        other.d1_databases?.[0]?.database_id,
      )
      expect(demo.r2_buckets?.[0]?.bucket_name).not.toBe(
        other.r2_buckets?.[0]?.bucket_name,
      )
      expect(demo.routes).not.toEqual(other.routes)
    }
    expect(demo.routes).toEqual([
      { pattern: 'demo.kotivalo.app', custom_domain: true },
    ])
    expect(demo.workers_dev).toBe(false)
    expect(demo.preview_urls).toBe(false)
  })

  test('The demo has no secrets, jobs or outside services', () => {
    const { demo } = wranglerConfig().env
    expect(demo.secrets?.required).toEqual([])
    expect(demo.triggers?.crons).toEqual([])
    expect(demo.vars).toMatchObject({
      APP_ENVIRONMENT: 'demo',
      EMAIL_TRANSPORT: 'off',
      PUSH_TRANSPORT: 'off',
      PAYMENTS: 'off',
      AI_PROVIDER: 'stored',
      INDEX_SOURCE: 'fixed',
    })
    expect(demo.ratelimits?.[0]).toMatchObject({
      name: 'DEMO_LIMIT',
      simple: { limit: 120, period: 60 },
    })
  })
})
