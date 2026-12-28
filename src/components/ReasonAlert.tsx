// An error about the whole action (src/lib/reasons.ts, AlertReason), with
// its title, as on the Design canvas (SignInErrors). role="alert" makes
// screen readers announce it. What the demo refuses is information, with the
// way to a free account.
import Alert from '@mui/material/Alert'
import AlertTitle from '@mui/material/AlertTitle'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import { PlusLine } from '#/components/PlusMark'
import { demoSignUpUrl } from '#/lib/demo'
import { plusLine, reasonText, type Reason } from '#/lib/reasons'
import { errorReference } from '#/lib/trace'
import { m } from '#/paraglide/messages.js'
import { getLocale } from '#/paraglide/runtime.js'

/**
 * `unexpected` also shows the error reference (spec: "Showing a reference
 * with an unexpected error"), which finds the failure in the logs.
 */
export function ReasonAlert({ reason }: { reason: Reason }) {
  const { title, text } = reasonText(reason)
  const plus = plusLine(reason)
  const reference = reason === 'unexpected' ? errorReference() : undefined
  const demo = reason === 'demo_read_only' || reason === 'demo_no_ai'
  return (
    <Alert severity={demo ? 'info' : 'error'}>
      {title === undefined ? null : <AlertTitle>{title}</AlertTitle>}
      {text}
      {plus === undefined ? null : (
        <Box sx={{ mt: 1 }}>
          <PlusLine variant="body1" color="inherit">
            {plus}
          </PlusLine>
        </Box>
      )}
      {demo ? (
        <Box sx={{ mt: 1 }}>
          <Button variant="contained" href={demoSignUpUrl(getLocale())}>
            {m.demo_create_account()}
          </Button>
        </Box>
      ) : null}
      {reference === undefined ? null : (
        <Box
          component="span"
          sx={{
            display: 'block',
            mt: 0.5,
            color: 'text.secondary',
            fontFamily: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
          }}
        >
          {m.error_reference({ reference })}
        </Box>
      )}
    </Alert>
  )
}
