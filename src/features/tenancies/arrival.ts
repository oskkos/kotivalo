// What the Tenancy page reads once on arriving from the new tenant form
// (openspec: documents, "Attaching the lease on the new tenant form").
import { useHydrated, useLocation, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { isReason, type Reason } from '#/lib/reasons'

/**
 * Whether the user arrived by saving a new tenant, and why the lease attached
 * on the form wasn't stored, if it wasn't (history state, not the URL): taken
 * once when the page mounts and cleared from the history entry, so that a
 * reload or a return doesn't show the pointer or the notice again.
 */
export function useArrival(): { chargesNext: boolean; leaseNotSaved?: Reason } {
  const navigate = useNavigate()
  const fromHistory = useLocation({
    select: (location) =>
      (location.state as { tenantAdded?: unknown }).tenantAdded === true,
  })
  const leaseReason = useLocation({
    select: (location) =>
      (location.state as { leaseNotSaved?: unknown }).leaseNotSaved,
  })
  const hydrated = useHydrated()
  const [shown] = useState(fromHistory && hydrated)
  const [leaseNotSaved] = useState<Reason | undefined>(() =>
    fromHistory && hydrated && typeof leaseReason === 'string'
      ? isReason(leaseReason)
        ? leaseReason
        : 'unexpected'
      : undefined,
  )
  useEffect(() => {
    if (!fromHistory) {
      return
    }
    void navigate({
      to: '.',
      replace: true,
      state: (previous) => ({
        ...previous,
        tenantAdded: undefined,
        leaseNotSaved: undefined,
      }),
    })
  }, [fromHistory, navigate])
  return { chargesNext: shown, leaseNotSaved }
}
