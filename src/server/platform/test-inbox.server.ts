// The test inbox (spec: "Test inbox for end-to-end tests"). Playwright runs
// apart from the Worker, so it reads the sign-in code from the emails the
// capture transport kept. Open only while capturing; production sends
// through Resend and gets a 404.
import { env } from 'cloudflare:workers'
import { capturedEmails, isCapturing, type MailerEnv } from './mailer.server'

/** GET /api/test/inbox?to=<address>: that address's emails, oldest first. */
export function testInboxResponse(
  request: Request,
  mailerEnv: Pick<MailerEnv, 'EMAIL_TRANSPORT'> = env,
): Response {
  if (!isCapturing(mailerEnv)) {
    return new Response('Not found', { status: 404 })
  }
  const to = new URL(request.url).searchParams.get('to')?.toLowerCase()
  const emails = capturedEmails
    .all()
    .filter((email) => email.to.toLowerCase() === to)
    .map(({ to: address, subject, text }) => ({ to: address, subject, text }))
  return Response.json(emails, { headers: { 'Cache-Control': 'no-store' } })
}

/**
 * POST /api/test/terms-version?email=<address>&version=<n>: sets the terms
 * version that account has accepted (none without `version`), so Playwright
 * can play an account that signed up before the terms existed or accepted an
 * older version. Open only while capturing.
 */
export async function testTermsVersionResponse(
  request: Request,
  mailerEnv: Pick<MailerEnv, 'EMAIL_TRANSPORT'> = env,
): Promise<Response> {
  if (!isCapturing(mailerEnv)) {
    return new Response('Not found', { status: 404 })
  }
  const params = new URL(request.url).searchParams
  const email = params.get('email')?.toLowerCase()
  const version = params.get('version')
  if (!email) {
    return new Response('Missing email', { status: 400 })
  }
  await env.DB.prepare(
    'UPDATE user SET terms_version = ?, terms_accepted_at = ? WHERE email = ?',
  )
    .bind(
      version === null ? null : Number(version),
      version === null ? null : Date.now(),
      email,
    )
    .run()
  return new Response(null, { status: 204 })
}

/**
 * POST /api/test/plus?email=<address>&plus=<true|false>: gives that account
 * Kotivalo Plus, or takes it away with `plus=false`, so Playwright can play a
 * user with Plus or without. Open only while capturing. In production an
 * operator grants Plus by hand (README, "Granting Plus by hand").
 */
export async function testPlusResponse(
  request: Request,
  mailerEnv: Pick<MailerEnv, 'EMAIL_TRANSPORT'> = env,
): Promise<Response> {
  if (!isCapturing(mailerEnv)) {
    return new Response('Not found', { status: 404 })
  }
  const params = new URL(request.url).searchParams
  const email = params.get('email')?.toLowerCase()
  if (!email) {
    return new Response('Missing email', { status: 400 })
  }
  if (params.get('plus') === 'false') {
    await env.DB.prepare(
      'DELETE FROM plus_subscriptions WHERE user_id IN (SELECT id FROM user WHERE email = ?)',
    )
      .bind(email)
      .run()
  } else {
    await env.DB.prepare(
      "INSERT OR REPLACE INTO plus_subscriptions (user_id, source, granted_at) SELECT id, 'manual', ? FROM user WHERE email = ?",
    )
      .bind(Date.now(), email)
      .run()
  }
  return new Response(null, { status: 204 })
}

/** What the reminders hook runs: the day and the one account. */
export interface TestRemindersRun {
  today: string
  /** `channel=push` runs the push reminders; email otherwise. */
  channel: 'email' | 'push'
  userId: string
  /** The app's own origin, for the links. */
  appUrl: string
}

/**
 * POST /api/test/reminders?today=<YYYY-MM-DD>&email=<address>[&channel=push]: runs the
 * daily reminders for that date, limited to that one account so parallel
 * Playwright tests don't use up each other's cap, with no waits between
 * sends. Answers the counts as JSON. Open only while capturing. The run is
 * passed in because the platform may not import features
 * (src/routes/api/test/reminders.ts).
 */
export async function testRemindersResponse(
  request: Request,
  run: (run: TestRemindersRun) => Promise<unknown>,
  mailerEnv: Pick<MailerEnv, 'EMAIL_TRANSPORT'> = env,
): Promise<Response> {
  if (!isCapturing(mailerEnv)) {
    return new Response('Not found', { status: 404 })
  }
  const url = new URL(request.url)
  const email = url.searchParams.get('email')?.toLowerCase()
  const today = url.searchParams.get('today')
  if (!email || !today || !/^\d{4}-\d{2}-\d{2}$/.test(today)) {
    return new Response('Missing email or today', { status: 400 })
  }
  const channel = url.searchParams.get('channel') ?? 'email'
  if (channel !== 'email' && channel !== 'push') {
    return new Response('Unknown channel', { status: 400 })
  }
  const account = await env.DB.prepare('SELECT id FROM user WHERE email = ?')
    .bind(email)
    .first<{ id: string }>()
  if (!account) {
    return new Response('No such account', { status: 404 })
  }
  const result = await run({
    today,
    channel,
    userId: account.id,
    appUrl: url.origin,
  })
  return Response.json(result, { headers: { 'Cache-Control': 'no-store' } })
}
