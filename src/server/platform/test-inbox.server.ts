// The test inbox (spec: "Test inbox for end-to-end tests"). Playwright runs
// apart from the Worker, so it reads the sign-in code from the emails the
// capture transport kept; on staging from the outbox. Open only where no email
// is sent (testHooksOpen); production sends through Resend and gets a 404.
import { env } from 'cloudflare:workers'
import { escapeHtml } from '#/server/email/layout'
import {
  capturedEmails,
  readOutbox,
  testHooksOpen,
  type EmailTransportEnv,
} from './mailer.server'

/** GET /api/test/inbox?to=<address>: that address's emails, oldest first. */
export async function testInboxResponse(
  request: Request,
  mailerEnv: EmailTransportEnv = env,
): Promise<Response> {
  if (!testHooksOpen(mailerEnv)) {
    return new Response('Not found', { status: 404 })
  }
  const to = new URL(request.url).searchParams.get('to')?.toLowerCase()
  const kept =
    mailerEnv.EMAIL_TRANSPORT === 'outbox'
      ? (await readOutbox(env.FILES)).reverse()
      : capturedEmails.all()
  const emails = kept
    .filter((email) => email.to.toLowerCase() === to)
    .map(({ to: address, subject, text }) => ({ to: address, subject, text }))
  return Response.json(emails, { headers: { 'Cache-Control': 'no-store' } })
}

/**
 * GET /api/test/outbox: the emails staging kept instead of sending, newest
 * first, as a page to read a sign-in code from on a phone. An operator's tool
 * in English, so it has no messages. Open only with the outbox transport.
 */
export async function testOutboxResponse(
  mailerEnv: EmailTransportEnv = env,
): Promise<Response> {
  if (mailerEnv.EMAIL_TRANSPORT !== 'outbox') {
    return new Response('Not found', { status: 404 })
  }
  const messages = await readOutbox(env.FILES)
  const items = messages.map(
    ({ to, subject, text, sentAt }) => `<article>
<h2>${escapeHtml(subject)}</h2>
<p>To ${escapeHtml(to)}, <time datetime="${escapeHtml(sentAt)}">${escapeHtml(sentAt)}</time></p>
<pre>${escapeHtml(text)}</pre>
</article>`,
  )
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Outbox</title>
<style>:root{color-scheme:light dark}body{font-family:system-ui,sans-serif;margin:16px}article{border-top:1px solid}h2{font-size:18px}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style>
</head>
<body>
<h1>Outbox</h1>
${items.join('\n') || '<p>No emails yet.</p>'}
</body>
</html>`
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

/**
 * POST /api/test/terms-version?email=<address>&version=<n>: sets the terms
 * version that account has accepted (none without `version`), so Playwright
 * can play an account that signed up before the terms existed or accepted an
 * older version. Open only with the test hooks.
 */
export async function testTermsVersionResponse(
  request: Request,
  mailerEnv: EmailTransportEnv = env,
): Promise<Response> {
  if (!testHooksOpen(mailerEnv)) {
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
 * user with Plus or without. Open only with the test hooks. In production an
 * operator grants Plus by hand (README, "Granting Plus by hand").
 */
export async function testPlusResponse(
  request: Request,
  mailerEnv: EmailTransportEnv = env,
): Promise<Response> {
  if (!testHooksOpen(mailerEnv)) {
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

/**
 * POST /api/test/whats-new?email=<address>&seen=<id>: sets the newest entry of
 * what is new that account has seen (none without `seen`), so Playwright can
 * play a user who has or hasn't seen the news. Open only with the test hooks.
 */
export async function testWhatsNewResponse(
  request: Request,
  mailerEnv: EmailTransportEnv = env,
): Promise<Response> {
  if (!testHooksOpen(mailerEnv)) {
    return new Response('Not found', { status: 404 })
  }
  const params = new URL(request.url).searchParams
  const email = params.get('email')?.toLowerCase()
  if (!email) {
    return new Response('Missing email', { status: 400 })
  }
  await env.DB.prepare('UPDATE user SET whats_new_seen = ? WHERE email = ?')
    .bind(params.get('seen'), email)
    .run()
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
 * sends. Answers the counts as JSON. Open only with the test hooks. The run is
 * passed in because the platform may not import features
 * (src/routes/api/test/reminders.ts).
 */
export async function testRemindersResponse(
  request: Request,
  run: (run: TestRemindersRun) => Promise<unknown>,
  mailerEnv: EmailTransportEnv = env,
): Promise<Response> {
  if (!testHooksOpen(mailerEnv)) {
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
