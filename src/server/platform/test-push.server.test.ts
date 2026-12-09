import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { addTestUser, emptyTables } from '#/test/users.server'
import { capturedPushes, createCapturePushSender } from './push.server'
import { testPushResponse } from './test-push.server'

const get = (query: string) =>
  new Request(`http://localhost/api/test/push?${query}`)

const target = (name: string) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/${name}`,
  p256dh: 'k',
  auth: 'a',
})

beforeEach(async () => {
  capturedPushes.clear()
  await emptyTables('push_subscriptions', 'user')
  await addTestUser('anna')
  await env.DB.prepare(
    "INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, created_at) VALUES ('s1', 'anna', ?, 'k', 'a', 0)",
  )
    .bind(target('anna').endpoint)
    .run()
})

describe('Test hook for push notifications', () => {
  test('returns the payloads sent to the account’s devices', async () => {
    const send = createCapturePushSender()
    const message = {
      ttlSeconds: 60,
      topic: 'reminders',
      urgency: 'normal' as const,
    }
    await send({ ...message, to: target('anna'), payload: '{"title":"A"}' })
    await send({ ...message, to: target('other'), payload: '{"title":"B"}' })

    const response = await testPushResponse(get('to=Anna@example.com'), {
      PUSH_TRANSPORT: 'capture',
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual([{ title: 'A' }])
  })

  test('is not found unless push messages are captured', async () => {
    const response = await testPushResponse(get('to=anna@example.com'), {
      PUSH_TRANSPORT: 'webpush',
    })

    expect(response.status).toBe(404)
  })

  test('wants an address', async () => {
    const response = await testPushResponse(get(''), {
      PUSH_TRANSPORT: 'capture',
    })

    expect(response.status).toBe(400)
  })
})
