// Staging's own check of Cloudflare Access (spec: "Only the owner reaches
// staging"). Access stands in front of staging.kotivalo.app and adds a signed
// token to each request it lets through. The Worker verifies that token
// itself, so removing or misconfiguring the Access application closes staging
// instead of opening its test hooks to everyone.
// https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/
import { env } from 'cloudflare:workers'
import type { Logger } from '#/server/log/log'
import { createRequestLogger } from './version.server'

const TOKEN_HEADER = 'Cf-Access-Jwt-Assertion'
const KEYS_MAX_AGE_MS = 60 * 60 * 1000
const RS256 = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }

export interface AccessEnv {
  APP_ENVIRONMENT: string
  /** `<team>.cloudflareaccess.com`. */
  ACCESS_TEAM_DOMAIN?: string
  /** The Access application's audience tag. */
  ACCESS_AUD?: string
}

type TeamKey = JsonWebKey & { kid: string }

interface AccessDeps {
  env?: AccessEnv
  fetch?: typeof fetch
  now?: () => number
  log?: Logger
}

/** The team's keys, kept in the isolate for an hour. */
const keysByTeam = new Map<string, { keys: TeamKey[]; fetchedAt: number }>()

async function teamKey(
  team: string,
  kid: string,
  now: number,
  doFetch: typeof fetch,
): Promise<TeamKey | undefined> {
  const cached = keysByTeam.get(team)
  if (cached && now - cached.fetchedAt < KEYS_MAX_AGE_MS) {
    const key = cached.keys.find((k) => k.kid === kid)
    if (key) {
      return key
    }
    // An unknown key: the team's keys may have been rotated.
  }
  const response = await doFetch(`https://${team}/cdn-cgi/access/certs`)
  if (!response.ok) {
    throw new Error(`Access keys responded ${String(response.status)}`)
  }
  const { keys } = await response.json<{ keys: TeamKey[] }>()
  keysByTeam.set(team, { keys, fetchedAt: now })
  return keys.find((k) => k.kid === kid)
}

/** A part of the token; throws when it isn't base64url. */
function decode(part: string): Uint8Array<ArrayBuffer> {
  const binary = atob(part.replaceAll('-', '+').replaceAll('_', '/'))
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

/** A JSON object part of the token, or null when it is anything else. */
function decodeObject(part: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(new TextDecoder().decode(decode(part)))
    return typeof value === 'object' && value !== null
      ? (value as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

async function isValidToken(
  token: string,
  accessEnv: AccessEnv,
  now: number,
  doFetch: typeof fetch,
): Promise<boolean> {
  const { ACCESS_TEAM_DOMAIN: team, ACCESS_AUD: audience } = accessEnv
  const [head, body, signature, ...rest] = token.split('.')
  if (!team || !audience || !head || !body || !signature || rest.length > 0) {
    return false
  }
  const header = decodeObject(head)
  const claims = decodeObject(body)
  if (header?.alg !== 'RS256' || typeof header.kid !== 'string' || !claims) {
    return false
  }
  const { aud, exp, nbf } = claims
  const seconds = now / 1000
  if (
    ![aud].flat().includes(audience) ||
    typeof exp !== 'number' ||
    exp <= seconds ||
    (nbf !== undefined && (typeof nbf !== 'number' || nbf > seconds))
  ) {
    return false
  }
  const jwk = await teamKey(team, header.kid, now, doFetch)
  if (!jwk) {
    return false
  }
  const key = await crypto.subtle.importKey('jwk', jwk, RS256, false, [
    'verify',
  ])
  let signatureBytes: Uint8Array<ArrayBuffer>
  try {
    signatureBytes = decode(signature)
  } catch {
    return false
  }
  return crypto.subtle.verify(
    RS256,
    key,
    signatureBytes,
    new TextEncoder().encode(`${head}.${body}`),
  )
}

/**
 * Handles the request, but on staging only with a valid Access token; 403
 * otherwise. Outside staging nothing is checked.
 */
export async function withAccess(
  request: Request,
  handle: () => Promise<Response>,
  deps: AccessDeps = {},
): Promise<Response> {
  const accessEnv: AccessEnv = deps.env ?? env
  if (accessEnv.APP_ENVIRONMENT !== 'staging') {
    return handle()
  }
  const log = deps.log ?? createRequestLogger()
  const token = request.headers.get(TOKEN_HEADER)
  let valid = false
  try {
    valid =
      token !== null &&
      (await isValidToken(
        token,
        accessEnv,
        (deps.now ?? Date.now)(),
        // Called through a closure, as in mailer.server.ts.
        deps.fetch ?? ((input, init) => fetch(input, init)),
      ))
  } catch (error) {
    // The team's keys can't be read: closed, not open.
    log.error('staging.access_check_failed', {}, error)
  }
  if (!valid) {
    log.warn('staging.access_refused', { hasToken: token !== null })
    return new Response('Forbidden', {
      status: 403,
      headers: { 'Cache-Control': 'no-store' },
    })
  }
  return handle()
}
