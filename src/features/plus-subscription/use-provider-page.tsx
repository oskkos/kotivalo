// Leaving for one of the payment provider's own pages: asks the server for
// its address and opens it, or gives the reason why not.
import { useEffect, useState } from 'react'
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
