// What the user can do to the flat on its details page: the actions of the
// menu and of the panels (flat-actions.ts), with restoring and the dialogs
// they open.
import { useState } from 'react'
import { currentTenancy } from '#/features/tenancies/status'
import { clientLog } from '#/lib/client-log'
import { failureReason } from '#/lib/network-error'
import type { Reason } from '#/lib/reasons'
import { restoreProperty } from './functions'
import type { FlatDetails } from './details.server'
import { DeleteFlatDialog } from './DeleteFlatDialog'
import { ArchiveDialog } from './ArchiveDialog'
import { flatActions } from './flat-actions'
import type { FlatCommand } from './flat-actions'

export function useFlatActions(
  view: FlatDetails,
  onChanged: () => Promise<void>,
) {
  const owner = view.role === 'owner'
  const current = currentTenancy(view.tenancies, view.today)
  const canEnd =
    current?.noticeGivenBy === null && current.validFrom <= view.today
      ? current
      : null
  const [archiving, setArchiving] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [restoreAlert, setRestoreAlert] = useState<Reason>()
  const [deleting, setDeleting] = useState(false)

  async function restore() {
    setRestoreAlert(undefined)
    setRestoring(true)
    try {
      const result = await restoreProperty({ data: { id: view.property.id } })
      if (!result.ok) {
        setRestoreAlert(result.reason)
        return
      }
      await onChanged()
    } catch (error) {
      clientLog.error('property.restore_failed', {}, error)
      setRestoreAlert(failureReason(error))
    } finally {
      setRestoring(false)
    }
  }

  const actions = flatActions({
    propertyId: view.property.id,
    owner,
    canRecord: view.plan.canRecord,
    canEndTenancyId: canEnd?.id ?? null,
    archived: view.archivedOn !== null,
  })
  function onAction(action: FlatCommand) {
    if (action === 'archive') {
      setArchiving(true)
    } else if (action === 'restore') {
      // One restore at a time from here. From 1200 px the band and the actions
      // under the menu have a state each, so both can send one: restoring
      // twice does nothing more.
      if (!restoring) {
        void restore()
      }
    } else {
      setDeleting(true)
    }
  }

  return {
    actions,
    onAction,
    /** A restore is being saved. */
    restoring,
    restore: () => {
      void restore()
    },
    /** Why the last restore failed. */
    restoreAlert,
    dialogs: (
      <>
        {deleting ? (
          <DeleteFlatDialog
            property={view.property}
            open
            onClose={() => {
              setDeleting(false)
            }}
            onArchive={() => {
              setDeleting(false)
              setArchiving(true)
            }}
          />
        ) : null}
        {archiving ? (
          <ArchiveDialog
            property={view.property}
            open
            onClose={() => {
              setArchiving(false)
            }}
          />
        ) : null}
      </>
    ),
  }
}
