// The account page's _Ilmoitukset_ section (openspec: reminders, "Turning
// email reminders on and off"): one switch for all of the user's email
// reminders, stored at once with no save button.
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import { useId, useState } from 'react'
import { ReasonAlert } from '#/components/ReasonAlert'
import { clientLog } from '#/lib/client-log'
import { failureReason } from '#/lib/network-error'
import type { AlertReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { setReminderEmails } from './functions'

interface Props {
  /** The stored switch. */
  reminderEmails: boolean
  /** Some flat of the user's is covered by Plus. */
  hasCoveredFlat: boolean
}

export function ReminderSection(props: Props) {
  const headingId = useId()
  const switchId = useId()
  const helpId = useId()
  const [on, setOn] = useState(props.reminderEmails)
  const [saving, setSaving] = useState(false)
  const [alert, setAlert] = useState<AlertReason>()

  async function change(next: boolean) {
    setAlert(undefined)
    setSaving(true)
    try {
      await setReminderEmails({ data: { on: next } })
      setOn(next)
    } catch (error) {
      clientLog.error('reminders.setting_save_failed', {}, error)
      setAlert(failureReason(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Stack component="section" aria-labelledby={headingId} sx={{ gap: 1 }}>
      <Typography id={headingId} variant="h3" component="h2">
        {m.reminder_section_title()}
      </Typography>
      {/* The whole row is the label, so the touch target is the row. */}
      <Box
        component="label"
        htmlFor={switchId}
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
          minHeight: 48,
          cursor: saving ? 'default' : 'pointer',
        }}
      >
        <Stack sx={{ gap: 0.25 }}>
          <Typography sx={{ fontWeight: 800 }}>
            {m.reminder_switch_label()}
          </Typography>
          <Typography id={helpId} variant="body2" color="text.secondary">
            {m.reminder_section_help()}
          </Typography>
        </Stack>
        <Switch
          checked={on}
          disabled={saving}
          onChange={(event) => {
            void change(event.target.checked)
          }}
          slotProps={{
            input: { id: switchId, 'aria-describedby': helpId },
          }}
        />
      </Box>
      {props.hasCoveredFlat ? null : (
        <Typography variant="body2" color="text.secondary">
          {m.reminder_plus_note()}
        </Typography>
      )}
      {alert === undefined ? null : <ReasonAlert reason={alert} />}
    </Stack>
  )
}
