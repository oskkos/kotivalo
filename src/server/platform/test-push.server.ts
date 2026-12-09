// The test hook for push notifications: Playwright runs apart from the
// Worker, so it reads the notifications the capture transport kept for an
// account's devices. Open only while capturing; production sends through the
// push services and gets a 404.
import { env } from 'cloudflare:workers'
import { capturedPushes, isCapturingPush, type PushEnv } from './push.server'

/**
 * GET /api/test/push?to=<address>: the payloads sent to the devices that
 * account has push reminders on, oldest first.
 */
export async function testPushResponse(
  request: Request,
  pushEnv: Pick<PushEnv, 'PUSH_TRANSPORT'> = env,
): Promise<Response> {
  if (!isCapturingPush(pushEnv)) {
    return new Response('Not found', { status: 404 })
  }
  const to = new URL(request.url).searchParams.get('to')?.toLowerCase()
  if (!to) {
    return new Response('Missing to', { status: 400 })
  }
  const { results } = await env.DB.prepare(
    'SELECT endpoint FROM push_subscriptions WHERE user_id IN (SELECT id FROM user WHERE email = ?)',
  )
    .bind(to)
    .all<{ endpoint: string }>()
  const pushes = capturedPushes
    .to(results.map((row) => row.endpoint))
    .map(({ payload }) => payload)
  return Response.json(pushes, { headers: { 'Cache-Control': 'no-store' } })
}
