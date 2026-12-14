// How this device can install Kotivalo: the one place every install offer
// reads (spec: "How Kotivalo can be installed on a device"). A small external
// store over the browser's own signals, read with `useSyncExternalStore`; the
// server's snapshot is `undefined`, so no offer is rendered on the server.
import { useSyncExternalStore } from 'react'
import type { BeforeInstallPromptEvent } from './install-global'
import { platformOf, type InstallPlatform } from './install-platform'
import { clientLog } from './client-log'

export interface InstallState {
  /** Running as an installed app, or `appinstalled` fired on this page. */
  installed: boolean
  platform: InstallPlatform
  /** iOS only: a browser inside another app, where Safari must be opened. */
  inAppBrowser: boolean
  /** The browser's own install dialog is available. */
  canPrompt: boolean
}

export type InstallOutcome = 'accepted' | 'dismissed'

export interface InstallStore {
  subscribe: (listener: () => void) => () => void
  getSnapshot: () => InstallState
  /** Opens the browser's install dialog; the event is used up. */
  prompt: () => Promise<InstallOutcome | undefined>
}

export function createInstallStore(
  win: Window & typeof globalThis,
): InstallStore {
  const kept = win.__kotivaloInstall
  let event: BeforeInstallPromptEvent | null = kept?.event ?? null
  let appInstalled = kept?.installed ?? false
  if (appInstalled) {
    clientLog.info('pwa.installed')
  }
  // Every browser has it; jsdom in component tests doesn't.
  const standalone =
    typeof win.matchMedia === 'function'
      ? win.matchMedia('(display-mode: standalone)')
      : undefined
  const device = platformOf(
    win.navigator.userAgent,
    win.navigator.maxTouchPoints,
  )
  const listeners = new Set<() => void>()
  let snapshot = compute()

  function compute(): InstallState {
    return {
      installed:
        appInstalled ||
        standalone?.matches === true ||
        win.navigator.standalone === true,
      platform: device.platform,
      inAppBrowser: device.inAppBrowser,
      canPrompt: event !== null,
    }
  }

  function changed() {
    const next = compute()
    if (
      next.installed === snapshot.installed &&
      next.canPrompt === snapshot.canPrompt
    ) {
      return
    }
    snapshot = next
    listeners.forEach((listener) => {
      listener()
    })
  }

  win.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    event = e as BeforeInstallPromptEvent
    changed()
  })
  win.addEventListener('appinstalled', () => {
    appInstalled = true
    clientLog.info('pwa.installed')
    changed()
  })
  standalone?.addEventListener('change', changed)

  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    getSnapshot: () => snapshot,
    async prompt() {
      const used = event
      if (used === null) {
        return undefined
      }
      event = null
      changed()
      await used.prompt()
      const { outcome } = await used.userChoice
      clientLog.info('pwa.install_prompt_answered', { outcome })
      return outcome
    },
  }
}
let store: InstallStore | undefined

function appStore(): InstallStore {
  store ??= createInstallStore(window)
  return store
}

/** The device's install state; `undefined` on the server and until hydrated. */
export function useInstall(): InstallState | undefined {
  return useSyncExternalStore(
    (listener) => appStore().subscribe(listener),
    () => appStore().getSnapshot(),
    () => undefined,
  )
}

export function promptInstall(): Promise<InstallOutcome | undefined> {
  return appStore().prompt()
}
