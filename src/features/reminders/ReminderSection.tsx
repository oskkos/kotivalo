// The account page's _Ilmoitukset_ section (openspec: reminders, "Turning
// email reminders on and off" and "Turning push reminders on for a
// device"; change-notifications, "Turning change notifications on and
// off"): one switch for all of the user's email reminders and one for their
// change notifications, both stored on the account, and under them one for
// this browser's notifications, stored with its subscription. All are stored
// at once with no save button.
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { PlusLine } from '#/components/PlusMark'
import { ReasonAlert } from '#/components/ReasonAlert'
import { clientLog } from '#/lib/client-log'
import { failureReason } from '#/lib/network-error'
import {
  currentSubscription,
  pushSupport,
  subscribe,
  unsubscribe,
} from '#/lib/push'
import type { Reason } from '#/lib/reasons'
import { setChangeNotifications } from '#/features/change-notifications/functions'
import { InstallHowLink } from '#/features/install/InstallHowLink'
import { m } from '#/paraglide/messages.js'
import {
  getPushDevice,
  removePushSubscription,
  savePushSubscription,
  setReminderEmails,
} from './functions'

interface Props {
  /** The stored email switch. */
  reminderEmails: boolean
  /** The stored change notifications switch. */
  changeNotifications: boolean
  /** Some flat of the user's is covered by Plus. */
  hasCoveredFlat: boolean
  /** The VAPID public key the browser subscribes with. */
  pushPublicKey: string
}

export function ReminderSection(props: Props) {
  const headingId = useId()
  const [on, setOn] = useState(props.reminderEmails)
  const [saving, setSaving] = useState(false)
  const [alert, setAlert] = useState<Reason>()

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
      <SwitchRow
        label={m.reminder_switch_label()}
        help={m.reminder_section_help()}
        checked={on}
        disabled={saving}
        onChange={(next) => {
          void change(next)
        }}
      />
      {alert === undefined ? null : <ReasonAlert reason={alert} />}
      <ChangeNotificationsSwitch stored={props.changeNotifications} />
      <DeviceSwitch publicKey={props.pushPublicKey} />
      {props.hasCoveredFlat ? null : (
        <PlusLine>{m.reminder_plus_note()}</PlusLine>
      )}
    </Stack>
  )
}

/** The switch for all of the user's change notifications, stored on the account. */
function ChangeNotificationsSwitch({ stored }: { stored: boolean }) {
  const [on, setOn] = useState(stored)
  const [saving, setSaving] = useState(false)
  const [alert, setAlert] = useState<Reason>()

  async function change(next: boolean) {
    setAlert(undefined)
    setSaving(true)
    try {
      await setChangeNotifications({ data: { on: next } })
      setOn(next)
    } catch (error) {
      clientLog.error('change_notifications.setting_save_failed', {}, error)
      setAlert(failureReason(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <SwitchRow
        label={m.change_notifications_switch_label()}
        help={m.change_notifications_switch_help({
          device: m.reminder_push_switch_label(),
        })}
        checked={on}
        disabled={saving}
        onChange={(next) => {
          void change(next)
        }}
      />
      {alert === undefined ? null : <ReasonAlert reason={alert} />}
    </>
  )
}

/**
 * What the device switch shows. Only the browser knows its subscription, so
 * the server renders `checking` and the browser resolves it.
 */
type DeviceState = 'checking' | 'unsupported' | 'denied' | 'off' | 'on'

function DeviceSwitch({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<DeviceState>('checking')
  const [saving, setSaving] = useState(false)
  const [alert, setAlert] = useState<Reason>()

  useEffect(() => {
    // The page may be left before the browser answers.
    const mounted = { current: true }
    void (async () => {
      try {
        const support = await pushSupport()
        if (support !== 'available') {
          if (mounted.current) {
            setState(support)
          }
          return
        }
        const subscription = await currentSubscription()
        const stored =
          subscription === undefined
            ? false
            : (
                await getPushDevice({
                  data: { endpoint: subscription.endpoint },
                })
              ).on
        if (mounted.current) {
          setState(stored ? 'on' : 'off')
        }
      } catch (error) {
        clientLog.error('reminders.push_state_failed', {}, error)
        if (mounted.current) {
          setState('off')
        }
      }
    })()
    return () => {
      mounted.current = false
    }
  }, [])

  async function turnOn() {
    const subscription = await subscribe(publicKey)
    if (subscription === 'denied') {
      setState('denied')
      return
    }
    const result = await savePushSubscription({ data: subscription })
    if (!result.ok) {
      // Not stored: leave the browser without a subscription too.
      await unsubscribe()
      setAlert(result.reason)
      return
    }
    setState('on')
  }

  async function turnOff() {
    const subscription = await currentSubscription()
    if (subscription !== undefined) {
      await removePushSubscription({
        data: { endpoint: subscription.endpoint },
      })
    }
    await unsubscribe()
    setState('off')
  }

  async function change(next: boolean) {
    setAlert(undefined)
    setSaving(true)
    try {
      await (next ? turnOn() : turnOff())
    } catch (error) {
      clientLog.error('reminders.push_save_failed', {}, error)
      setAlert(failureReason(error))
    } finally {
      setSaving(false)
    }
  }

  const note =
    state === 'unsupported'
      ? m.reminder_push_unsupported()
      : state === 'denied'
        ? m.reminder_push_denied()
        : undefined

  return (
    <>
      <SwitchRow
        label={m.reminder_push_switch_label()}
        help={m.reminder_push_switch_help()}
        checked={state === 'on'}
        disabled={saving || (state !== 'on' && state !== 'off')}
        onChange={(next) => {
          void change(next)
        }}
        note={note}
      />
      {/* Outside the switch's label, so it is a control of its own. */}
      {state === 'unsupported' ? <InstallHowLink /> : null}
      {alert === undefined ? null : <ReasonAlert reason={alert} />}
    </>
  )
}

function SwitchRow(props: {
  label: string
  help: string
  checked: boolean
  disabled: boolean
  onChange: (checked: boolean) => void
  /** Why the switch can't be used, under the help text. */
  note?: ReactNode
}) {
  const switchId = useId()
  const helpId = useId()
  const noteId = useId()
  return (
    // The whole row is the label, so the touch target is the row.
    <Box
      component="label"
      htmlFor={switchId}
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 2,
        minHeight: 48,
        cursor: props.disabled ? 'default' : 'pointer',
      }}
    >
      <Stack sx={{ gap: 0.25 }}>
        <Typography sx={{ fontWeight: 800 }}>{props.label}</Typography>
        <Typography id={helpId} variant="body2" color="text.secondary">
          {props.help}
        </Typography>
        {props.note === undefined ? null : (
          <Typography id={noteId} variant="body2" color="text.primary">
            {props.note}
          </Typography>
        )}
      </Stack>
      <Switch
        checked={props.checked}
        disabled={props.disabled}
        onChange={(event) => {
          props.onChange(event.target.checked)
        }}
        slotProps={{
          input: {
            id: switchId,
            'aria-describedby':
              props.note === undefined ? helpId : `${helpId} ${noteId}`,
          },
        }}
      />
    </Box>
  )
}
