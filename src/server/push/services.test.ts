import { describe, expect, test } from 'vitest'
import { pushServiceOf } from './services'

describe('pushServiceOf', () => {
  test.each([
    ['https://fcm.googleapis.com/fcm/send/abc', 'https://fcm.googleapis.com'],
    [
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://updates.push.services.mozilla.com',
    ],
    ['https://web.push.apple.com/QAbc', 'https://web.push.apple.com'],
    [
      'https://db5p.notify.windows.com/w/?token=abc',
      'https://db5p.notify.windows.com',
    ],
  ])('accepts %s', (endpoint, origin) => {
    expect(pushServiceOf(endpoint)).toBe(origin)
  })

  test.each([
    ['plain http', 'http://fcm.googleapis.com/fcm/send/abc'],
    ['a port', 'https://fcm.googleapis.com:8443/fcm/send/abc'],
    ['credentials', 'https://user:pass@fcm.googleapis.com/fcm/send/abc'],
    ['a name only', 'https://user@fcm.googleapis.com/fcm/send/abc'],
    ['a look-alike host', 'https://fcm.googleapis.com.attacker.example/push'],
    ['a prefixed host', 'https://evilfcm.googleapis.com.example/push'],
    ['a suffix without the dot', 'https://xnotify.windows.com/push'],
    ['another host', 'https://attacker.example/push'],
    ['an address', 'https://127.0.0.1/push'],
    ['not a URL', 'fcm.googleapis.com/fcm/send/abc'],
    ['empty', ''],
  ])('refuses %s', (_name, endpoint) => {
    expect(pushServiceOf(endpoint)).toBeUndefined()
  })

  test('the host is compared in lower case', () => {
    expect(pushServiceOf('https://FCM.GoogleAPIs.com/x')).toBe(
      'https://fcm.googleapis.com',
    )
  })
})
