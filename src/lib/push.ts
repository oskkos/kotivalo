// The browser's side of push reminders (openspec: reminders, "Turning push
// reminders on for a device"): whether this browser can receive them, its
// current subscription, subscribing and unsubscribing. Browser only: call it
// after hydration, never during the server render.
import { fromBase64Url } from './base64url'

/** A subscription as the server stores it. */
export interface BrowserSubscription {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

/**
 * What this browser allows: `unsupported` without the Push API or the
 * service worker (iOS Safari in a tab, a development server),
 * `denied` when notifications were refused in its settings.
 */
export type PushSupport = 'unsupported' | 'denied' | 'available'

/** How long to wait for the service worker the app is registering. */
const READY_WAIT_MS = 3000

/**
 * The service worker's registration, if the app registered one. On a fresh
 * page load it may still be registering, so `ready` is awaited a moment; in
 * a development server there is none and it gives up.
 */
async function registration(): Promise<ServiceWorkerRegistration | undefined> {
  if (!('serviceWorker' in navigator)) {
    return undefined
  }
  const found = await navigator.serviceWorker.getRegistration()
  if (found !== undefined) {
    return found
  }
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<undefined>((resolve) => {
      setTimeout(() => {
        resolve(undefined)
      }, READY_WAIT_MS)
    }),
  ])
}

export async function pushSupport(): Promise<PushSupport> {
  if (
    typeof window === 'undefined' ||
    !('PushManager' in window) ||
    !('Notification' in window)
  ) {
    return 'unsupported'
  }
  if ((await registration()) === undefined) {
    return 'unsupported'
  }
  return Notification.permission === 'denied' ? 'denied' : 'available'
}

function asStored(
  subscription: PushSubscription,
): BrowserSubscription | undefined {
  const json = subscription.toJSON()
  const p256dh = json.keys?.p256dh
  const auth = json.keys?.auth
  if (json.endpoint === undefined || !p256dh || !auth) {
    return undefined
  }
  return { endpoint: json.endpoint, keys: { p256dh, auth } }
}

/** This browser's subscription, if it has one. */
export async function currentSubscription(): Promise<
  BrowserSubscription | undefined
> {
  if (!('PushManager' in window)) {
    return undefined
  }
  const subscription = await (
    await registration()
  )?.pushManager.getSubscription()
  return subscription ? asStored(subscription) : undefined
}

/**
 * Asks for permission (call it from a tap only) and subscribes this browser
 * with the app's public key. `denied` when the user refused.
 */
export async function subscribe(
  publicKey: string,
): Promise<BrowserSubscription | 'denied'> {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    return 'denied'
  }
  const found = await registration()
  if (found === undefined) {
    throw new Error('No service worker')
  }
  const subscription = await found.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: fromBase64Url(publicKey),
  })
  const stored = asStored(subscription)
  if (stored === undefined) {
    throw new Error('The subscription has no keys')
  }
  return stored
}

/** Unsubscribes this browser; nothing if it has no subscription. */
export async function unsubscribe(): Promise<void> {
  if (!('PushManager' in window)) {
    return
  }
  const subscription = await (
    await registration()
  )?.pushManager.getSubscription()
  await subscription?.unsubscribe()
}
