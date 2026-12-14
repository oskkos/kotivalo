// Kotivalo's service worker, registered by the root route in production
// (src/routes/__root.tsx). It makes the app installable and does two things:
//
// 1. Keeps the build's hashed files (/assets/*) once fetched, so the
//    installed app starts fast. Their names change with their content, so
//    a cached copy is never stale.
// 2. Shows the offline page (/offline) when a page can't be loaded.
// 3. Shows push reminders (openspec: reminders, "The reminder
//    notification") and change notifications (openspec: change-notifications,
//    "The change notification"), and opens their page when one is selected.
//
// It never caches pages, server function responses, /api/* or files: those
// may hold a signed-in user's data, which must not outlive sign-out on a
// shared device. Everything else goes straight to the network.
//
// A changed sw.js replaces the old one at once (skipWaiting, claim): it
// serves only immutable files and the offline page, so there's no old
// version for open tabs to depend on.

const ASSETS = 'kotivalo-assets-v1'
const PAGES = 'kotivalo-pages-v1'
const OFFLINE = '/offline'
/** Old builds' files are dropped beyond this many. */
const MAX_ASSETS = 120

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(PAGES)
      .then((cache) => cache.add(OFFLINE))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const current = [ASSETS, PAGES]
      for (const name of await caches.keys()) {
        if (!current.includes(name)) {
          await caches.delete(name)
        }
      }
      if (self.registration.navigationPreload) {
        await self.registration.navigationPreload.enable()
      }
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') {
    return
  }
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) {
    return
  }
  if (request.mode === 'navigate') {
    event.respondWith(navigate(event))
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(asset(event))
  }
})

/** Pages always come from the network; the offline page if that fails. */
async function navigate(event) {
  try {
    const preloaded = await event.preloadResponse
    const response = preloaded ?? (await fetch(event.request))
    // Once per service worker start: refresh the offline page, in case its
    // text changed in a deploy.
    if (!refreshed) {
      refreshed = true
      event.waitUntil(refreshOfflinePage())
    }
    return response
  } catch {
    const offline = await caches.match(OFFLINE, { cacheName: PAGES })
    return offline ?? Response.error()
  }
}

let refreshed = false

async function refreshOfflinePage() {
  try {
    await (await caches.open(PAGES)).add(OFFLINE)
  } catch {
    // Keep the copy we have.
  }
}

/** Hashed build files: the cached copy, else the network's, kept. */
async function asset(event) {
  const cache = await caches.open(ASSETS)
  const cached = await cache.match(event.request)
  if (cached) {
    return cached
  }
  const response = await fetch(event.request)
  if (response.ok) {
    event.waitUntil(keep(cache, event.request, response.clone()))
  }
  return response
}

async function keep(cache, request, response) {
  await cache.put(request, response)
  const keys = await cache.keys()
  // Oldest first: drop what is over the limit.
  for (const key of keys.slice(0, Math.max(0, keys.length - MAX_ASSETS))) {
    await cache.delete(key)
  }
}

/**
 * A push reminder or change notification. The subscription is made with `userVisibleOnly`, so every
 * push must show a notification: one that doesn't parse shows a plain one.
 */
self.addEventListener('push', (event) => {
  let payload
  try {
    payload = (event.data && event.data.json()) || {}
  } catch {
    payload = {}
  }
  const title = typeof payload.title === 'string' ? payload.title : 'Kotivalo'
  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof payload.body === 'string' ? payload.body : '',
      // A new notification replaces the previous one on the device.
      tag: typeof payload.tag === 'string' ? payload.tag : 'kotivalo-reminders',
      // ...and still alerts: without it a replacing one arrives silently.
      // A change notification that continues a person's session sends
      // `renotify: false` and replaces the earlier one quietly.
      renotify: payload.renotify !== false,
      icon: '/icons/icon-192.png',
      data: { path: typeof payload.path === 'string' ? payload.path : '/' },
    }),
  )
})

/** A path of this app only: `/…`, never `//host` or another origin. */
function samePath(path) {
  return typeof path === 'string' &&
    path.startsWith('/') &&
    !path.startsWith('//')
    ? path
    : '/'
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(
    samePath(event.notification.data && event.notification.data.path),
    self.location.origin,
  )
  if (url.origin !== self.location.origin) {
    return
  }
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      })
      const open = windows.find(
        (client) => new URL(client.url).origin === self.location.origin,
      )
      if (open) {
        try {
          await open.focus()
          await open.navigate(url.href)
          return
        } catch {
          // A window the service worker doesn't control can't be navigated:
          // open the page in a new one instead.
        }
      }
      await self.clients.openWindow(url.href)
    })(),
  )
})
