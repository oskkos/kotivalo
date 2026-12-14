import { runInNewContext } from 'node:vm'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { INSTALL_HEAD_SCRIPT } from './install-head-script'
import type { BeforeInstallPromptEvent } from './install-global'

const log = vi.hoisted(() => ({ info: vi.fn() }))
vi.mock('./client-log', () => ({ clientLog: log }))

const { createInstallStore } = await import('./install')

const ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
const FIREFOX_ANDROID =
  'Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0'
const FIREFOX_WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0'

interface Setup {
  userAgent?: string
  touchPoints?: number
  standalone?: boolean
  navigatorStandalone?: boolean
}

function fakeWindow(setup: Setup = {}) {
  const win = new EventTarget() as unknown as Window & typeof globalThis
  const media = Object.assign(new EventTarget(), {
    matches: setup.standalone === true,
  })
  Object.assign(win, {
    navigator: {
      userAgent: setup.userAgent ?? FIREFOX_WINDOWS,
      maxTouchPoints: setup.touchPoints ?? 0,
      standalone: setup.navigatorStandalone,
    },
    matchMedia: () => media,
  })
  return { win, media }
}

function promptEvent(outcome: 'accepted' | 'dismissed' = 'accepted') {
  const event = new Event('beforeinstallprompt', {
    cancelable: true,
  }) as BeforeInstallPromptEvent
  event.prompt = vi.fn(() => Promise.resolve())
  event.userChoice = Promise.resolve({ outcome })
  return event
}

beforeEach(() => {
  log.info.mockClear()
})

describe('How Kotivalo can be installed on a device', () => {
  it('A kept install prompt', () => {
    // The head script runs before the app: it keeps the event and prevents
    // the default handling; the store, created after hydration, adopts it.
    const win = new EventTarget() as unknown as Window & typeof globalThis
    runInNewContext(INSTALL_HEAD_SCRIPT, { window: win })
    const event = promptEvent()
    win.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)

    const { win: app } = fakeWindow({ userAgent: ANDROID, touchPoints: 5 })
    app.__kotivaloInstall = win.__kotivaloInstall
    const store = createInstallStore(app)
    expect(store.getSnapshot().canPrompt).toBe(true)
  })

  it("Installing with the browser's prompt", async () => {
    const { win } = fakeWindow({ userAgent: ANDROID, touchPoints: 5 })
    const store = createInstallStore(win)
    const event = promptEvent('accepted')
    win.dispatchEvent(event)
    expect(store.getSnapshot().canPrompt).toBe(true)

    const listener = vi.fn()
    store.subscribe(listener)
    await expect(store.prompt()).resolves.toBe('accepted')
    expect(event.prompt).toHaveBeenCalledTimes(1)
    // The event is used up.
    expect(store.getSnapshot().canPrompt).toBe(false)
    await expect(store.prompt()).resolves.toBeUndefined()
    expect(event.prompt).toHaveBeenCalledTimes(1)

    win.dispatchEvent(new Event('appinstalled'))
    expect(store.getSnapshot().installed).toBe(true)
    expect(listener).toHaveBeenCalled()
  })

  it('Running installed', () => {
    const { win } = fakeWindow({ userAgent: ANDROID, standalone: true })
    const store = createInstallStore(win)
    win.dispatchEvent(promptEvent())
    expect(store.getSnapshot().installed).toBe(true)
  })

  it('Running installed on an iPhone', () => {
    const { win } = fakeWindow({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)',
      navigatorStandalone: true,
    })
    expect(createInstallStore(win).getSnapshot().installed).toBe(true)
  })

  it('Installing from the browser menu while the page is open', () => {
    const { win, media } = fakeWindow({ userAgent: ANDROID })
    const store = createInstallStore(win)
    expect(store.getSnapshot().installed).toBe(false)
    media.matches = true
    media.dispatchEvent(new Event('change'))
    expect(store.getSnapshot().installed).toBe(true)
  })

  it('An iPad in desktop mode', () => {
    const { win } = fakeWindow({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.1 Safari/605.1.15',
      touchPoints: 5,
    })
    expect(createInstallStore(win).getSnapshot().platform).toBe('ios')
  })

  it('A computer', () => {
    const { win } = fakeWindow({ userAgent: FIREFOX_WINDOWS })
    const state = createInstallStore(win).getSnapshot()
    expect(state).toMatchObject({ platform: 'computer', canPrompt: false })
  })

  it('Android without an install prompt', () => {
    const { win } = fakeWindow({ userAgent: FIREFOX_ANDROID, touchPoints: 5 })
    const state = createInstallStore(win).getSnapshot()
    expect(state).toMatchObject({ platform: 'android', canPrompt: false })
  })
})

describe('Install outcomes in the logs', () => {
  it('Accepting the install is logged', async () => {
    const { win } = fakeWindow({ userAgent: ANDROID })
    const store = createInstallStore(win)
    win.dispatchEvent(promptEvent('accepted'))
    await store.prompt()
    expect(log.info).toHaveBeenCalledExactlyOnceWith(
      'pwa.install_prompt_answered',
      { outcome: 'accepted' },
    )
  })

  it("Dismissing the browser's dialog is logged", async () => {
    const { win } = fakeWindow({ userAgent: ANDROID })
    const store = createInstallStore(win)
    win.dispatchEvent(promptEvent('dismissed'))
    await store.prompt()
    expect(log.info).toHaveBeenCalledExactlyOnceWith(
      'pwa.install_prompt_answered',
      { outcome: 'dismissed' },
    )
  })

  it('The installed event is logged', () => {
    const { win } = fakeWindow({ userAgent: ANDROID })
    createInstallStore(win)
    win.dispatchEvent(new Event('appinstalled'))
    expect(log.info).toHaveBeenCalledExactlyOnceWith('pwa.installed')
  })

  it('Showing an offer is not logged', () => {
    const { win } = fakeWindow({ userAgent: ANDROID })
    const store = createInstallStore(win)
    win.dispatchEvent(promptEvent())
    store.getSnapshot()
    expect(log.info).not.toHaveBeenCalled()
  })
})
