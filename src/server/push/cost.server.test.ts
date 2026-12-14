// The Workers Free plan gives a cron run, and a request, 10 ms of CPU
// (reminders design.md, decision 13; change notifications design.md,
// decision 6). This encrypts and signs 40 messages in workerd, a push run's
// cap, and 10, a change notification's cap, in the saving request, and
// writes the time down so a slow change shows in the test output; the bound
// is loose because a test runner is slower than a Worker's own isolate, and
// workerd's clock only moves on I/O, so a figure of 0 is not proof.
import { describe, expect, test } from 'vitest'
import { toBase64Url } from '#/lib/base64url'
import { CHANGE_PUSH_MAX_DEVICES } from '#/features/change-notifications/limits'
import { browserKeys } from '#/test/push'
import { encryptPayload } from './encrypt'
import { importVapidKey, vapidToken } from './vapid'

/** Encrypts `count` messages and signs one token; the milliseconds taken. */
async function cost(count: number): Promise<number> {
  const devices = await Promise.all(
    Array.from({ length: count }, () => browserKeys()),
  )
  const vapid = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign'],
  )
  const jwk = await crypto.subtle.exportKey('jwk', vapid.privateKey)
  const keys = {
    publicKey: toBase64Url(
      new Uint8Array(await crypto.subtle.exportKey('raw', vapid.publicKey)),
    ),
    privateKey: jwk.d ?? '',
  }
  const payload = new TextEncoder().encode(
    JSON.stringify({
      title: 'Vuokra myöhässä',
      body: 'Koivupolku 7 A 4',
      path: '/properties/0b7c3e1e-0000-4000-8000-000000000000',
      tag: 'kotivalo-reminders',
    }),
  )

  const started = performance.now()
  const key = await importVapidKey(keys)
  await vapidToken(
    {
      audience: 'https://fcm.googleapis.com',
      subject: 'https://kotivalo.app',
      expiresAt: 1_800_000_000,
    },
    key,
  )
  const bodies: Uint8Array[] = []
  for (const device of devices) {
    bodies.push(await encryptPayload(payload, device.subscription))
  }
  const took = performance.now() - started

  expect(bodies).toHaveLength(count)
  return took
}

describe('The cost of a push run', () => {
  test('40 messages are encrypted and one token is signed per service', async () => {
    const took = await cost(40)
    console.info(`push: 40 messages and a token in ${took.toFixed(1)} ms`)
    expect(took).toBeLessThan(1000)
  })

  test("a change notification's cap of messages and one token", async () => {
    const took = await cost(CHANGE_PUSH_MAX_DEVICES)
    console.info(
      `push: ${String(CHANGE_PUSH_MAX_DEVICES)} change notifications and a token in ${took.toFixed(1)} ms`,
    )
    expect(took).toBeLessThan(1000)
  })
})
