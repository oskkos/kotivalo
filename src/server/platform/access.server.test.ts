import { env } from 'cloudflare:workers'
import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { withAccess, type AccessEnv } from './access.server'
import { createCaptureLogger } from './logger.server'

const AUD = 'staging-application'
const NOW = Date.UTC(2026, 11, 22, 12)
const RS256 = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }

interface TestKey {
  kid: string
  privateKey: CryptoKey
  jwk: JsonWebKey & { kid: string }
}

async function createKey(kid: string): Promise<TestKey> {
  const pair = await crypto.subtle.generateKey(
    {
      ...RS256,
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
    },
    true,
    ['sign', 'verify'],
  )
  const jwk = await crypto.subtle.exportKey('jwk', pair.publicKey)
  return { kid, privateKey: pair.privateKey, jwk: { ...jwk, kid } }
}

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
const part = (value: unknown) =>
  base64url(new TextEncoder().encode(JSON.stringify(value)))

let teamKey: TestKey
let otherKey: TestKey
beforeAll(async () => {
  teamKey = await createKey('key-1')
  otherKey = await createKey('key-2')
})

/** A token as Access signs it, expiring in an hour. */
async function token(
  claims: Record<string, unknown> = {},
  key = teamKey,
  header: Record<string, unknown> = {},
): Promise<string> {
  const signed = `${part({ alg: 'RS256', kid: key.kid, ...header })}.${part({
    aud: [AUD],
    exp: NOW / 1000 + 3600,
    nbf: NOW / 1000 - 1,
    ...claims,
  })}`
  const signature = await crypto.subtle.sign(
    RS256,
    key.privateKey,
    new TextEncoder().encode(signed),
  )
  return `${signed}.${base64url(new Uint8Array(signature))}`
}

// The keys are cached per team in the module, so each test has its own team.
let teamNumber = 0
let staging: AccessEnv
let published: TestKey[]
const fetchKeys = vi.fn<typeof fetch>()
beforeEach(() => {
  teamNumber += 1
  staging = {
    APP_ENVIRONMENT: 'staging',
    ACCESS_TEAM_DOMAIN: `team-${String(teamNumber)}.cloudflareaccess.com`,
    ACCESS_AUD: AUD,
  }
  published = [teamKey]
  fetchKeys.mockReset()
  fetchKeys.mockImplementation(() =>
    Promise.resolve(Response.json({ keys: published.map((k) => k.jwk) })),
  )
})

async function visit(
  jwt?: string,
  options: { env?: AccessEnv; path?: string; now?: number } = {},
) {
  const handle = vi.fn(() => Promise.resolve(new Response('the page')))
  const { log, lines } = createCaptureLogger()
  const response = await withAccess(
    new Request(`https://staging.kotivalo.app${options.path ?? '/sign-in'}`, {
      headers: jwt === undefined ? {} : { 'Cf-Access-Jwt-Assertion': jwt },
    }),
    handle,
    {
      env: options.env ?? staging,
      fetch: fetchKeys,
      now: () => options.now ?? NOW,
      log,
    },
  )
  return { status: response.status, handled: handle.mock.calls.length, lines }
}

const REFUSED = { status: 403, handled: 0 }
const SERVED = { status: 200, handled: 1 }

describe('Only the owner reaches staging', () => {
  test('A request without an Access token is refused', async () => {
    const result = await visit(undefined, { path: '/api/test/outbox' })

    expect(result).toMatchObject(REFUSED)
    expect(result.lines).toEqual([
      expect.objectContaining({
        level: 'warn',
        event: 'staging.access_refused',
      }),
    ])
  })

  test('A request with a valid token is served', async () => {
    expect(await visit(await token())).toMatchObject(SERVED)
    expect(fetchKeys.mock.calls[0]?.[0]).toBe(
      `https://${String(staging.ACCESS_TEAM_DOMAIN)}/cdn-cgi/access/certs`,
    )
  })

  test('A token for another application is refused', async () => {
    expect(
      await visit(await token({ aud: ['another-application'] })),
    ).toMatchObject(REFUSED)
  })

  test('An expired token is refused', async () => {
    expect(await visit(await token({ exp: NOW / 1000 - 60 }))).toMatchObject(
      REFUSED,
    )
  })

  test('Production checks no token', async () => {
    const production = { APP_ENVIRONMENT: 'production' }
    expect(await visit(undefined, { env: production })).toMatchObject(SERVED)
    expect(fetchKeys).not.toHaveBeenCalled()
  })

  test('a token without an expiry or not valid yet is refused', async () => {
    expect(await visit(await token({ exp: undefined }))).toMatchObject(REFUSED)
    expect(await visit(await token({ nbf: NOW / 1000 + 60 }))).toMatchObject(
      REFUSED,
    )
  })

  test('a forged or altered token is refused', async () => {
    // Signed with another key under the team key's id.
    expect(
      await visit(await token({}, { ...otherKey, kid: teamKey.kid })),
    ).toMatchObject(REFUSED)
    // Another payload under a valid signature.
    const [head, , signature] = (await token()).split('.')
    const body = part({ aud: [AUD], exp: NOW / 1000 + 7200 })
    expect(await visit(`${head}.${body}.${signature}`)).toMatchObject(REFUSED)
    expect(
      await visit(await token({}, teamKey, { alg: 'none' })),
    ).toMatchObject(REFUSED)
  })

  test.each(['', 'nonsense', 'a.b.c', 'bnVsbA.bnVsbA.x'])(
    'a malformed token is refused: "%s"',
    async (jwt) => {
      expect(await visit(jwt)).toMatchObject(REFUSED)
    },
  )

  test('staging without its Access settings refuses everyone', async () => {
    expect(
      await visit(await token({ aud: [''] }), {
        env: { APP_ENVIRONMENT: 'staging', ACCESS_AUD: '' },
      }),
    ).toMatchObject(REFUSED)
  })

  test("reads the team's keys once an hour, and again for an unknown key", async () => {
    await visit(await token())
    await visit(await token())
    expect(fetchKeys).toHaveBeenCalledTimes(1)

    published = [teamKey, otherKey]
    expect(await visit(await token({}, otherKey))).toMatchObject(SERVED)
    expect(fetchKeys).toHaveBeenCalledTimes(2)

    const later = NOW + 61 * 60 * 1000
    const fresh = await token({ exp: later / 1000 + 60 })
    expect(await visit(fresh, { now: later })).toMatchObject(SERVED)
    expect(fetchKeys).toHaveBeenCalledTimes(3)
  })

  test("refuses and logs when the team's keys can't be read", async () => {
    fetchKeys.mockResolvedValue(new Response('', { status: 500 }))
    const result = await visit(await token())

    expect(result).toMatchObject(REFUSED)
    expect(result.lines[0]).toMatchObject({
      level: 'error',
      event: 'staging.access_check_failed',
    })
  })

  test('this environment is local, so nothing is checked by default', async () => {
    expect(env.APP_ENVIRONMENT).toBe('local')
    const response = await withAccess(new Request('http://localhost/'), () =>
      Promise.resolve(new Response('ok')),
    )
    expect(response.status).toBe(200)
  })
})
