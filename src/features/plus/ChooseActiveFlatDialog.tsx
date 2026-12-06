// Choosing the flat that stays active on the free tier, from the flats list's
// card or a read-only flat's band (openspec: plus, "Choosing the active
// flat"). Confirming lands on the flats list with a notice.
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Stack from '@mui/material/Stack'
import { useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { noticeState } from '#/components/NavigationNotice'
import { ReasonAlert } from '#/components/ReasonAlert'
import { clientLog } from '#/lib/client-log'
import { failureReason } from '#/lib/network-error'
import type { AlertReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { chooseActiveFlat } from './functions'
import type { ChoiceFlat } from './standing'

export function ChooseActiveFlatDialog(props: {
  flats: readonly ChoiceFlat[]
  /** The flat selected when the dialog opens, if any. */
  selected?: string
  open: boolean
  onClose: () => void
}) {
  const router = useRouter()
  const [chosen, setChosen] = useState(props.selected ?? '')
  const [alert, setAlert] = useState<AlertReason>()
  const [busy, setBusy] = useState(false)

  async function choose() {
    const flat = props.flats.find((f) => f.id === chosen)
    if (flat === undefined) {
      return
    }
    setAlert(undefined)
    setBusy(true)
    try {
      const result = await chooseActiveFlat({ data: { propertyId: flat.id } })
      if (result.ok) {
        await router.navigate({
          to: '/',
          state: noticeState(
            m.plus_choose_notice({ address: flat.streetAddress }),
          ),
        })
        await router.invalidate()
        return
      }
      setAlert(result.reason)
    } catch (error) {
      clientLog.error('plus.choice_failed', {}, error)
      setAlert(failureReason(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      aria-labelledby="choose-active-flat-title"
    >
      <DialogTitle
        id="choose-active-flat-title"
        sx={{ fontSize: 20, fontWeight: 900, lineHeight: 1.3 }}
      >
        {m.plus_choose_title()}
      </DialogTitle>
      <DialogContent>
        <Stack sx={{ gap: 1.5 }}>
          <DialogContentText>{m.plus_choose_text()}</DialogContentText>
          <RadioGroup
            aria-labelledby="choose-active-flat-title"
            value={chosen}
            onChange={(event) => {
              setChosen(event.target.value)
            }}
          >
            {props.flats.map((flat) => (
              <FormControlLabel
                key={flat.id}
                value={flat.id}
                control={<Radio />}
                label={flat.streetAddress}
              />
            ))}
          </RadioGroup>
          <DialogContentText sx={{ fontWeight: 800 }}>
            {m.plus_choose_final()}
          </DialogContentText>
          {alert === undefined ? null : <ReasonAlert reason={alert} />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button variant="text" color="inherit" onClick={props.onClose}>
          {m.plus_choose_cancel()}
        </Button>
        <Button
          loading={busy}
          disabled={chosen === ''}
          onClick={() => {
            void choose()
          }}
        >
          {m.plus_choose_confirm()}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
