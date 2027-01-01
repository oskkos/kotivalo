// pnpm stripe:check <email>: tries a Stripe account without paying
// (openspec: plus-subscription; README, "Payments"). It reads the account, the
// product, the customer portal's settings and the webhook endpoint and names
// what is wrong, then opens a payment page in each language with the app's own
// createBilling() for you to look at. On Enter it closes the pages and deletes
// the customers it made. The key comes from STRIPE_SECRET_KEY and is never
// printed.
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'
import { settingsProblems, type StripeSettings } from './settings.ts'

const root = fileURLToPath(new URL('../../', import.meta.url))
const LANGUAGES = ['fi', 'sv', 'en'] as const

/** Stripe's answer to a list. */
interface List<T> {
  data: T[]
}

/** Loads a module of the app, whose imports plain Node can't resolve. */
async function load<T>(path: string): Promise<T> {
  const { module } = await runnerImport<T>(`${root}${path}`, {
    configFile: false,
    root,
    logLevel: 'error',
    resolve: { alias: { '#': `${root}src` } },
  })
  return module
}

/** The product of the environment, from the settings or from wrangler.jsonc. */
function productId(live: boolean): string {
  const given = process.env.STRIPE_PRODUCT_ID
  if (given) {
    return given
  }
  const environment = live ? 'production' : 'staging'
  // The comments go first: wrangler.jsonc is not JSON.
  const source = readFileSync(`${root}wrangler.jsonc`, 'utf8').replace(
    /("(?:\\.|[^"\\])*")|\/\/.*|\/\*[\s\S]*?\*\//g,
    (_, text: string | undefined) => text ?? '',
  )
  const config = JSON.parse(source.replace(/,(\s*[}\]])/g, '$1')) as {
    env: Partial<Record<string, { vars: Partial<Record<string, string>> }>>
  }
  const id = config.env[environment]?.vars.STRIPE_PRODUCT_ID
  if (!id) {
    throw new Error(
      `wrangler.jsonc has no STRIPE_PRODUCT_ID for ${environment}: give it in the environment`,
    )
  }
  return id
}

function redact(text: string): string {
  return text.replace(/\b(sk|rk)_(live|test)_[\w*]+/g, '$1_$2_…')
}

async function main(): Promise<void> {
  const email = process.argv.at(2)
  const key = process.env.STRIPE_SECRET_KEY
  if (!email?.includes('@') || !key) {
    console.error(
      'Usage: STRIPE_SECRET_KEY=rk_… pnpm stripe:check <your email address>',
    )
    process.exitCode = 1
    return
  }
  const live = /^(sk|rk)_live_/.test(key)
  const authorization = `Bearer ${key}`
  const product = productId(live)

  const { createBilling, STRIPE_API_VERSION } = await load<
    typeof import('../../src/server/platform/billing.server.ts')
  >('src/server/platform/billing.server.ts')
  const { m } = await load<typeof import('../../src/paraglide/messages.js')>(
    'src/paraglide/messages.js',
  )
  const { plusPriceText } = await load<
    typeof import('../../src/features/plus-subscription/price-text.ts')
  >('src/features/plus-subscription/price-text.ts')
  const { plusPrice } = await load<
    typeof import('../../src/lib/plus-price.ts')
  >('src/lib/plus-price.ts')

  // The app's own error leaves Stripe's message out, and the message names the
  // permission a restricted key lacks: print it here.
  const tellingFetch: typeof fetch = async (input, init) => {
    const response = await fetch(input, init)
    if (!response.ok) {
      const { error } = (await response
        .clone()
        .json()
        .catch(() => ({}))) as { error?: { message?: string } }
      console.log(redact(`  Stripe: ${error?.message ?? 'no message'}`))
    }
    return response
  }
  const billing = createBilling(
    {
      PAYMENTS: 'stripe',
      APP_ENVIRONMENT: live ? 'production' : 'staging',
      STRIPE_PRODUCT_ID: product,
      STRIPE_SECRET_KEY: key,
    },
    { fetch: tellingFetch },
  )
  if (!billing) {
    throw new Error('No provider')
  }

  async function stripe(method: 'GET' | 'DELETE', path: string) {
    const response = await fetch(`https://api.stripe.com/v1${path}`, {
      method,
      headers: {
        Authorization: authorization,
        'Stripe-Version': STRIPE_API_VERSION,
      },
    })
    const body: unknown = await response.json()
    if (!response.ok) {
      // Stripe's message names the permission a restricted key lacks.
      const { error } = body as { error?: { message?: string } }
      throw new Error(
        `${String(response.status)} ${error?.message ?? 'no message'}`,
      )
    }
    return body
  }

  let failures = 0
  const report = (text: string) => {
    failures += 1
    console.log(redact(`✗ ${text}`))
  }

  async function read<T>(name: string, path: string): Promise<T | undefined> {
    try {
      return (await stripe('GET', path)) as T
    } catch (error) {
      report(`${name}: could not be read (${String(error)})`)
      return undefined
    }
  }

  console.log(`Stripe in ${live ? 'LIVE' : 'test'} mode, product ${product}\n`)
  const portals = await read<List<NonNullable<StripeSettings['portal']>>>(
    'Portal',
    '/billing_portal/configurations?is_default=true&limit=1',
  )
  const endpoints = await read<
    List<NonNullable<StripeSettings['webhookEndpoints']>[number]>
  >('Webhook', '/webhook_endpoints?limit=100')
  const settings: StripeSettings = {
    account: await read<NonNullable<StripeSettings['account']>>(
      'Account',
      '/account',
    ),
    product: await read<NonNullable<StripeSettings['product']>>(
      'Product',
      `/products/${product}`,
    ),
    portal: portals && (portals.data[0] ?? null),
    webhookEndpoints: endpoints?.data,
  }
  for (const problem of settingsProblems(settings, { live })) {
    report(problem)
  }
  if (failures === 0) {
    console.log('✓ The settings read are as they should be')
  }

  // A customer for each language: opening a page closes the customer's others.
  const customers: string[] = []
  try {
    console.log('\nPayment pages (look, do not pay):')
    for (const locale of LANGUAGES) {
      const { customerId } = await billing.createCustomer({
        userId: `stripe-check-${String(Date.now())}-${locale}`,
        email,
        locale,
      })
      customers.push(customerId)
      const { url } = await billing.openCheckout({
        customerId,
        interval: 'year',
        locale,
        successUrl: 'https://kotivalo.app/plus/ready',
        cancelUrl: 'https://kotivalo.app/plus',
        submitMessage: m.plus_checkout_terms(
          { price: plusPriceText(plusPrice('year'), 'year', locale) },
          { locale },
        ),
      })
      console.log(`  ${locale}: ${url}`)
    }
    await enter('\nPress Enter to close the pages and delete the customers.')
  } catch (error) {
    report(`Payment page: ${String(error)}`)
  } finally {
    for (const customerId of customers) {
      try {
        await billing.closeCheckouts(customerId)
        await stripe('DELETE', `/customers/${customerId}`)
      } catch (error) {
        report(`Delete customer ${customerId} by hand: ${String(error)}`)
      }
    }
  }
  if (failures > 0) {
    process.exitCode = 1
  }
}

/** Waits for Enter; Ctrl-C and a closed input go on to the cleanup too. */
function enter(question: string): Promise<void> {
  const lines = createInterface({
    input: process.stdin,
    output: process.stdout,
  })
  return new Promise((resolve) => {
    const done = () => {
      lines.close()
      resolve()
    }
    lines.once('SIGINT', done)
    lines.once('close', () => {
      resolve()
    })
    lines.question(question, done)
  })
}

try {
  await main()
} catch (error) {
  console.error(redact(String(error)))
  process.exitCode = 1
}
