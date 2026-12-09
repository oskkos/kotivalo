// The service worker's push handlers (public/sw.js), run against a fake
// `self`: it is plain JavaScript served without a build.
import { readFileSync } from 'node:fs'
import { describe, expect, test, vi } from 'vitest'

type Listener = (event: Record<string, unknown>) => void

function loadWorker(windows: { url: string }[] = []) {
  const listeners = new Map<string, Listener>()
  const shown: { title: string; options: Record<string, unknown> }[] = []
  const opened: string[] = []
  const navigated: string[] = []
  const clients = windows.map((w) => ({
    url: w.url,
    focus: vi.fn(() => Promise.resolve()),
    navigate: vi.fn((url: string) => {
      navigated.push(url)
      return Promise.resolve()
    }),
  }))
  const self = {
    location: { origin: 'https://kotivalo.app' },
    addEventListener: (type: string, listener: Listener) => {
      listeners.set(type, listener)
    },
    registration: {
      showNotification: (title: string, options: Record<string, unknown>) => {
        shown.push({ title, options })
        return Promise.resolve()
      },
    },
    clients: {
      matchAll: () => Promise.resolve(clients),
      openWindow: (url: string) => {
        opened.push(url)
        return Promise.resolve()
      },
    },
  }
  const source = readFileSync(
    new URL('../../public/sw.js', import.meta.url),
    'utf8',
  )
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const run = new Function('self', 'caches', source) as (
    self: unknown,
    caches: unknown,
  ) => void
  run(self, {})

  async function dispatch(type: string, event: Record<string, unknown>) {
    let waited: Promise<unknown> = Promise.resolve()
    listeners.get(type)?.({
      ...event,
      waitUntil: (promise: Promise<unknown>) => {
        waited = promise
      },
    })
    await waited
  }
  return { dispatch, shown, opened, navigated, clients }
}

const pushOf = (data: string | null) => ({
  data:
    data === null
      ? null
      : { json: () => JSON.parse(data) as unknown, text: () => data },
})

const click = (path: unknown) => ({
  notification: { close: vi.fn(), data: { path } },
})

describe('the service worker’s push reminders', () => {
  test('shows the payload’s title, body and tag with the path, alerting again', async () => {
    const worker = loadWorker()

    await worker.dispatch(
      'push',
      pushOf(
        JSON.stringify({
          title: 'Vuokra myöhässä',
          body: 'Koivupolku 7 A 4',
          tag: 'kotivalo-reminders',
          path: '/properties/p1/rent/t1/2027-01',
        }),
      ),
    )

    expect(worker.shown).toEqual([
      {
        title: 'Vuokra myöhässä',
        options: expect.objectContaining({
          body: 'Koivupolku 7 A 4',
          tag: 'kotivalo-reminders',
          renotify: true,
          data: { path: '/properties/p1/rent/t1/2027-01' },
        }) as unknown,
      },
    ])
  })

  test('a payload that doesn’t parse still shows a notification', async () => {
    const worker = loadWorker()

    await worker.dispatch('push', pushOf('not json'))
    await worker.dispatch('push', pushOf(null))

    expect(worker.shown.map((n) => n.title)).toEqual(['Kotivalo', 'Kotivalo'])
  })

  test('a click opens the reminder’s page in a new window', async () => {
    const worker = loadWorker()

    await worker.dispatch('notificationclick', click('/properties/p1/tenancy'))

    expect(worker.opened).toEqual([
      'https://kotivalo.app/properties/p1/tenancy',
    ])
  })

  test('a click focuses an open window of the app and navigates it', async () => {
    const worker = loadWorker([{ url: 'https://kotivalo.app/flats' }])

    await worker.dispatch('notificationclick', click('/year-summary'))

    expect(worker.navigated).toEqual(['https://kotivalo.app/year-summary'])
    expect(worker.clients[0].focus).toHaveBeenCalled()
    expect(worker.opened).toEqual([])
  })

  test.each([
    ['another origin', 'https://attacker.example/x'],
    ['a protocol-relative address', '//attacker.example/x'],
    ['no path', undefined],
  ])('a click with %s opens the app’s front page', async (_name, path) => {
    const worker = loadWorker()

    await worker.dispatch('notificationclick', click(path))

    expect(worker.opened).toEqual(['https://kotivalo.app/'])
  })
})
