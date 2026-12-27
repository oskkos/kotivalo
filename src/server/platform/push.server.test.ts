import { describe, expect, test } from 'vitest'
import { fromBase64Url, toBase64Url } from '#/lib/base64url'
import { PushError, type PushMessage } from '#/server/push/message'
import { browserKeys, decryptPayload } from '#/test/push'
import { newVapidKeys } from '../../../scripts/push/keys'
import {
  capturedPushes,
  createCapturePushSender,
  createSendPush,
  createWebPushSender,
} from './push.server'

interface Sent {
  url: string
  headers: Headers
  body: Uint8Array
}

async function setUp(status = 201) {
  const keys = await newVapidKeys()
  const sent: Sent[] = []
  const send = createWebPushSender({
    keys,
    subject: 'https://kotivalo.app',
    now: () => new Date(Date.UTC(2027, 0, 6, 10)),
    fetch: (input, init) => {
      sent.push({
        url:
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.href
              : input.url,
        headers: new Headers(init?.headers),
        body: new Uint8Array(init?.body as Uint8Array),
      })
      return Promise.resolve(new Response(null, { status }))
    },
  })
  return { keys, sent, send }
}

async function message(endpoint = 'https://fcm.googleapis.com/fcm/send/a') {
  const browser = await browserKeys()
  const push: PushMessage = {
    to: { endpoint, ...browser.subscription },
    payload: JSON.stringify({ title: 'Vuokra myöhässä' }),
    ttlSeconds: 72000,
    topic: 'reminders',
    urgency: 'normal',
  }
  return { browser, push }
}

const claimsOf = (authorization: string | null) => {
  const token = /t=([^,]+)/.exec(authorization ?? '')?.[1] ?? ''
  return JSON.parse(
    new TextDecoder().decode(fromBase64Url(token.split('.')[1])),
  ) as { aud: string; exp: number; sub: string }
}

describe('the webpush transport', () => {
  test('posts the encrypted payload with the headers', async () => {
    const { keys, sent, send } = await setUp()
    const { browser, push } = await message()

    await send(push)

    expect(sent).toHaveLength(1)
    const [request] = sent
    expect(request.url).toBe(push.to.endpoint)
    expect(request.headers.get('Content-Encoding')).toBe('aes128gcm')
    expect(request.headers.get('TTL')).toBe('72000')
    expect(request.headers.get('Topic')).toBe('reminders')
    expect(request.headers.get('Urgency')).toBe('normal')
    expect(request.headers.get('Authorization')).toMatch(
      new RegExp(`^vapid t=[\\w-]+\\.[\\w-]+\\.[\\w-]+, k=${keys.publicKey}$`),
    )
    expect(claimsOf(request.headers.get('Authorization'))).toEqual({
      aud: 'https://fcm.googleapis.com',
      exp: Date.UTC(2027, 0, 6, 22) / 1000,
      sub: 'https://kotivalo.app',
    })
    // The body's header: a record of 4096 bytes and a 65-byte key id.
    expect(new DataView(request.body.buffer).getUint32(16)).toBe(4096)
    expect(request.body[20]).toBe(65)
    const plain = await decryptPayload(
      request.body,
      browser.pair,
      browser.subscription.auth,
    )
    expect(new TextDecoder().decode(plain)).toBe(push.payload)
  })

  test('signs one token per push service', async () => {
    const { sent, send } = await setUp()

    await send((await message('https://fcm.googleapis.com/a')).push)
    await send((await message('https://fcm.googleapis.com/b')).push)
    await send((await message('https://web.push.apple.com/c')).push)

    const [first, second, third] = sent.map((s) =>
      s.headers.get('Authorization'),
    )
    expect(second).toBe(first)
    expect(claimsOf(third).aud).toBe('https://web.push.apple.com')
  })

  test.each([
    [404, 'gone'],
    [410, 'gone'],
    [429, 'rate_limited'],
    [503, 'unavailable'],
    [400, 'rejected'],
    [413, 'rejected'],
    [401, 'unauthorized'],
    [403, 'unauthorized'],
  ])('status %i fails as %s', async (status, failure) => {
    const { send } = await setUp(status)
    const { push } = await message()

    const error = await send(push).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(PushError)
    expect((error as PushError).failure).toBe(failure)
    expect((error as PushError).message).not.toContain('fcm')
  })

  test('a network failure is unavailable', async () => {
    const send = createWebPushSender({
      keys: await newVapidKeys(),
      subject: 'https://kotivalo.app',
      fetch: () => Promise.reject(new TypeError('Network down')),
    })

    await expect(send((await message()).push)).rejects.toMatchObject({
      failure: 'unavailable',
    })
  })

  test('an endpoint that is not a known push service is never requested', async () => {
    const { sent, send } = await setUp()

    await expect(
      send((await message('https://attacker.example/push')).push),
    ).rejects.toMatchObject({ failure: 'rejected' })
    expect(sent).toEqual([])
  })

  test('keys that can never be encrypted for are gone, never requested', async () => {
    const { sent, send } = await setUp()
    const { push } = await message()
    // 65 bytes from 0x04, but not a point on the curve.
    const offCurve = toBase64Url(
      new Uint8Array([4, ...new Array<number>(64).fill(0)]),
    )

    for (const keys of [
      { p256dh: 'AAAA', auth: 'AAAA' },
      { p256dh: offCurve, auth: push.to.auth },
    ]) {
      await expect(
        send({ ...push, to: { ...push.to, ...keys } }),
      ).rejects.toMatchObject({ failure: 'gone' })
    }
    expect(sent).toEqual([])
  })
})

describe('choosing the push transport', () => {
  const base = {
    VAPID_PUBLIC_KEY: 'x',
    APP_URL: 'https://kotivalo.app',
  }

  test('webpush without the private key fails loudly', () => {
    expect(() =>
      createSendPush({ ...base, PUSH_TRANSPORT: 'webpush' }),
    ).toThrow(/VAPID_PRIVATE_KEY/)
  })

  test('off sends nothing, as in the demo', async () => {
    capturedPushes.clear()
    const { push } = await message()

    await expect(
      createSendPush({ ...base, PUSH_TRANSPORT: 'off' })(push),
    ).rejects.toBeInstanceOf(PushError)
    expect(capturedPushes.all()).toEqual([])
  })

  test('an unknown transport fails loudly', () => {
    expect(() => createSendPush({ ...base, PUSH_TRANSPORT: 'fcm' })).toThrow(
      /PUSH_TRANSPORT/,
    )
  })

  test('capture keeps the payload, parsed', async () => {
    capturedPushes.clear()
    const { push } = await message()

    await createSendPush({ ...base, PUSH_TRANSPORT: 'capture' })(push)

    expect(capturedPushes.all()).toEqual([
      { endpoint: push.to.endpoint, payload: { title: 'Vuokra myöhässä' } },
    ])
    capturedPushes.clear()
    await createCapturePushSender()(push)
    expect(capturedPushes.to([push.to.endpoint])).toHaveLength(1)
  })
})
