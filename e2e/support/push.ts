// Push reminders in Playwright without a push service (openspec: reminders).
// `stubPush` replaces the browser's permission and PushManager before the
// app loads: subscribing gives a subscription on fcm.googleapis.com with
// fixed keys, kept in localStorage so it survives reloads in the same
// browser context (one context is one device). The server stores it; the
// capture transport keeps what a run sends, read with `pushNotifications`.
import { expect, type APIRequestContext, type Page } from '@playwright/test'

export interface PushStub {
  /** The browser has the Push API; `false` plays iOS Safari in a tab. */
  supported?: boolean
  /** Notification.permission on load. */
  permission?: NotificationPermission
  /** What the permission request answers. */
  answer?: 'granted' | 'denied'
}

/** Must be called before the page loads the app. */
export async function stubPush(page: Page, stub: PushStub = {}): Promise<void> {
  await page.addInitScript(
    ({ supported, permission, answer }) => {
      const KEY = 'test-push-subscription'
      if (!supported) {
        // @ts-expect-error -- removing the API the browser has
        delete window.PushManager
        return
      }
      let current: NotificationPermission =
        (localStorage.getItem(
          'test-push-permission',
        ) as NotificationPermission | null) ?? permission
      Object.defineProperty(Notification, 'permission', {
        configurable: true,
        get: () => current,
      })
      Notification.requestPermission = () => {
        current = answer
        localStorage.setItem('test-push-permission', current)
        return Promise.resolve(current)
      }
      const toSubscription = (endpoint: string) => ({
        endpoint,
        toJSON: () => ({
          endpoint,
          keys: {
            p256dh:
              'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
            auth: 'BTBZMqHH6r4Tts7J_aSIgg', // gitleaks:allow (RFC 8291 example key)
          },
        }),
        unsubscribe: () => {
          localStorage.removeItem(KEY)
          return Promise.resolve(true)
        },
      })
      PushManager.prototype.getSubscription = function () {
        const endpoint = localStorage.getItem(KEY)
        return Promise.resolve(
          (endpoint === null
            ? null
            : toSubscription(endpoint)) as unknown as PushSubscription,
        )
      }
      PushManager.prototype.subscribe = function () {
        const endpoint =
          localStorage.getItem(KEY) ??
          `https://fcm.googleapis.com/fcm/send/${crypto.randomUUID()}`
        localStorage.setItem(KEY, endpoint)
        return Promise.resolve(
          toSubscription(endpoint) as unknown as PushSubscription,
        )
      }
    },
    {
      supported: stub.supported ?? true,
      permission: stub.permission ?? 'default',
      answer: stub.answer ?? 'granted',
    },
  )
}

/** The payload of a push reminder, as the service worker shows it. */
export interface PushNotification {
  title: string
  body: string
  path: string
  tag: string
}

/** The notifications sent to the devices `email`'s account has push reminders on. */
export async function pushNotifications(
  request: APIRequestContext,
  email: string,
): Promise<PushNotification[]> {
  const response = await request.get(
    `/api/test/push?${new URLSearchParams({ to: email })}`,
  )
  expect(response.ok()).toBe(true)
  return (await response.json()) as PushNotification[]
}
