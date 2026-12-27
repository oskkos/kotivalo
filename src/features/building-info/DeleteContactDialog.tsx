// Confirming the removal of a building contact (openspec: building-info,
// "Changing and removing a building contact"): it names the contact and says
// everyone with access to the flat loses it.
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import Stack from '@mui/material/Stack'
import { useId, useState } from 'react'
import { ReasonAlert } from '#/components/ReasonAlert'
import { clientLog } from '#/lib/client-log'
import { failureReason } from '#/lib/network-error'
import type { AlertReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { removeBuildingContact } from './functions'

interface Props {
  open: boolean
  propertyId: string
  contactId: string
  /** The contact's name, or its kind when it has none. */
  name: string
  onClose: () => void
  onRemoved: () => void
}

export function DeleteContactDialog(props: Props) {
  const titleId = useId()
  const [busy, setBusy] = useState(false)
  const [alert, setAlert] = useState<AlertReason>()

  async function remove() {
    setAlert(undefined)
    setBusy(true)
    try {
      const result = await removeBuildingContact({
        data: { propertyId: props.propertyId, contactId: props.contactId },
      })
      if (result.ok) {
        props.onRemoved()
      } else {
        setAlert(result.reason)
      }
    } catch (error) {
      clientLog.error('building_info.remove_failed', {}, error)
      setAlert(failureReason(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={props.open} onClose={props.onClose} aria-labelledby={titleId}>
      <DialogTitle
        id={titleId}
        sx={{ fontSize: 20, fontWeight: 900, lineHeight: 1.3 }}
      >
        {m.building_delete_title()}
      </DialogTitle>
      <DialogContent>
        <Stack sx={{ gap: 1.5 }}>
          <DialogContentText>
            {m.building_delete_text({ name: props.name })}
          </DialogContentText>
          {alert === undefined ? null : <ReasonAlert reason={alert} />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" disabled={busy} onClick={props.onClose}>
          {m.building_cancel()}
        </Button>
        <Button
          color="error"
          variant="contained"
          disabled={busy}
          onClick={() => void remove()}
        >
          {m.building_delete_confirm()}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
