// The line by the add document form's file that tells what the reading of a
// housing company paper did (openspec: read-paper-on-file-choice, "Filling in
// a document from its paper"), and the button that starts it for a file
// chosen before the kind. Nothing here stops saving.
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { ReasonAlert } from '#/components/ReasonAlert'
import { m } from '#/paraglide/messages.js'
import type { PaperStatus } from './usePaperReading'

function statusText(status: PaperStatus): string | undefined {
  switch (status.name) {
    // `demo` is told by an alert of its own.
    case 'idle':
    case 'demo':
      return undefined
    case 'reading':
      return m.charge_invoice_reading()
    case 'done':
      return m.charge_invoice_form_done()
    case 'nothing':
      return m.charge_invoice_form_nothing()
    case 'failed':
      return m.charge_invoice_form_failed()
    case 'too_large':
      return m.charge_invoice_form_too_large()
    case 'limit':
      return status.returns.day === 'today'
        ? m.charge_invoice_form_limit_today({ time: status.returns.time })
        : m.charge_invoice_form_limit_tomorrow({ time: status.returns.time })
  }
}

export function PaperStatusLine(props: {
  status: PaperStatus
  /** Shown when the file can be read by a button: the kind and the switch allow it. */
  onRead: (() => void) | undefined
  disabled: boolean
}) {
  const text = statusText(props.status)
  return (
    // Always there while the form may read, so a screen reader hears the
    // text that appears in it.
    <Stack role="status" sx={{ gap: 0.75 }}>
      {text === undefined ? null : (
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
          {props.status.name === 'reading' ? (
            <CircularProgress size={18} thickness={6} aria-hidden="true" />
          ) : null}
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {text}
          </Typography>
        </Stack>
      )}
      {props.status.name === 'demo' ? (
        <ReasonAlert reason="demo_no_ai" />
      ) : null}
      {props.onRead === undefined ? null : (
        <Button
          type="button"
          variant="outlined"
          disabled={props.disabled}
          onClick={props.onRead}
          sx={{ minHeight: 48, borderRadius: 999, alignSelf: 'flex-start' }}
        >
          {m.charge_invoice_read()}
        </Button>
      )}
    </Stack>
  )
}
