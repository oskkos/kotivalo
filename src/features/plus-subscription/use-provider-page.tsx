// Leaving for one of the payment provider's own pages: asks the server for
// its address and opens it, or gives the reason why not. And coming back from
// one with the browser's back button, which the provider can't tell us about.
import { useEffect, useEffectEvent, useState } from 'react'
import { clientLog } from '#/lib/client-log'
import { failureReason } from '#/lib/network-error'
import type { AlertReason } from '#/lib/reasons'
import type { PageResult } from './subscription.server'

export function useProviderPage(open: () => Promise<PageResult>) {
  const [busy, setBusy] = useState(false)
  const [alert, setAlert] = useState<AlertReason>()

  useEffect(() => {
    // Going back may show this page as it was left, with the button busy.
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setBusy(false)
      }
    }
    window.addEventListener('pageshow', onShow)
    return () => {
      window.removeEventListener('pageshow', onShow)
    }
  }, [])

  async function go() {
    setBusy(true)
    setAlert(undefined)
    try {
      const result = await open()
      if (result.ok) {
        // Stays busy: the browser is leaving.
        window.location.assign(result.url)
        return
      }
      setAlert(result.reason)
    } catch (error) {
      clientLog.error('plus.provider_page_failed', {}, error)
      setAlert(failureReason(error))
    }
    setBusy(false)
  }

  return { busy, alert, go }
}

const LEFT_KEY = 'kotivalo:left-for-provider'

/** Remembers in this tab that the user went to change their subscription. */
export function rememberLeaving(): void {
  try {
    window.sessionStorage.setItem(LEFT_KEY, '1')
  } catch {
    // Storage is blocked: the webhook still brings the new state.
  }
}

function takeLeaving(): boolean {
  try {
    const left = window.sessionStorage.getItem(LEFT_KEY) !== null
    window.sessionStorage.removeItem(LEFT_KEY)
    return left
  } catch {
    return false
  }
}

/**
 * Calls `onReturn` once when the user is back after `rememberLeaving()`,
 * whether the page loads again or the browser shows it as it was left.
 */
export function useReturnFromProvider(onReturn: () => void): void {
  const returned = useEffectEvent(() => {
    if (takeLeaving()) {
      onReturn()
    }
  })
  useEffect(() => {
    returned()
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        returned()
      }
    }
    window.addEventListener('pageshow', onShow)
    return () => {
      window.removeEventListener('pageshow', onShow)
    }
  }, [])
}
