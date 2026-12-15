// /account/email: changing the account's email address (openspec:
// account-email). Three steps behind an introduction: a code from the current
// address, the new address, and a code from the new address. The page keeps
// the current code and sends it with each call; the server checks it each time.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useForm } from '@tanstack/react-form'
import { useState } from 'react'
import { Page } from '#/components/Page'
import { ReasonAlert } from '#/components/ReasonAlert'
import { SupportLink } from '#/components/SupportLink'
import { TextField } from '#/components/form/TextField'
import { CodeField } from '#/features/authentication/CodeField'
import { clientLog } from '#/lib/client-log'
import { failureReason } from '#/lib/network-error'
import { currentSubscription } from '#/lib/push'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { SIGN_IN_CODE } from '#/server/auth/auth'
import {
  changeOwnEmail,
  checkEmailChangeCurrentCode,
  requestEmailChangeCurrentCode,
  requestEmailChangeNewCode,
} from './functions'
import { newEmailCodeInput } from './schemas'

interface Props {
  /** The account's current address. */
  email: string
  /** Invitations to the current address, answered before the change. */
  pendingInvitations: number
  onCancel: () => void
  /** The address was changed: leave for the account page. */
  onChanged: () => void
}

type Step = 'start' | 'current' | 'address' | 'confirm'

/** The reasons that belong under a field, not in an alert. */
const FIELD_REASONS: ReadonlySet<string> = new Set<FieldReason>([
  'code_wrong',
  'code_invalid',
  'email_invalid',
  'email_required',
  'email_unchanged',
])

function isFieldReason(reason: string): reason is FieldReason {
  return FIELD_REASONS.has(reason)
}

const emailOnly = newEmailCodeInput.pick({ newEmail: true })

export function ChangeEmailPage(props: Props) {
  const [step, setStep] = useState<Step>('start')
  const [currentCode, setCurrentCode] = useState('')
  const [newCode, setNewCode] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [codeReason, setCodeReason] = useState<FieldReason>()
  const [addressReason, setAddressReason] = useState<FieldReason>()
  const [alert, setAlert] = useState<AlertReason>()
  const [busy, setBusy] = useState(false)

  /** Runs one server call with the busy state, reasons cleared and failures logged. */
  async function run(event: string, call: () => Promise<void>) {
    setBusy(true)
    setAlert(undefined)
    setCodeReason(undefined)
    setAddressReason(undefined)
    try {
      await call()
    } catch (error) {
      clientLog.error(event, {}, error)
      setAlert(failureReason(error))
    } finally {
      setBusy(false)
    }
  }

  /** The current address's code failed: back to the first step. */
  function restart(reason: FieldReason | AlertReason) {
    setCurrentCode('')
    setNewCode('')
    setStep('start')
    // A code that was right at step one and is wrong now was replaced, e.g. by
    // a request in another tab. The field is gone, so it is told as expired.
    setAlert(isFieldReason(reason) ? 'code_expired' : reason)
  }

  const sendCurrent = () =>
    run('account.email_change_code_request_failed', async () => {
      const result = await requestEmailChangeCurrentCode()
      if (result.ok) {
        setCurrentCode('')
        setStep('current')
      } else if (!isFieldReason(result.reason)) {
        setAlert(result.reason)
      }
    })

  const checkCurrent = () =>
    run('account.email_change_code_check_failed', async () => {
      const result = await checkEmailChangeCurrentCode({
        data: { currentCode },
      })
      if (result.ok) {
        setStep('address')
      } else if (isFieldReason(result.reason)) {
        setCodeReason(result.reason)
      } else {
        setAlert(result.reason)
      }
    })

  const sendNew = (address: string) =>
    run('account.email_change_new_code_request_failed', async () => {
      const result = await requestEmailChangeNewCode({
        data: { currentCode, newEmail: address },
      })
      if (result.ok) {
        setNewEmail(address)
        setNewCode('')
        setStep('confirm')
      } else if (result.code === 'current') {
        restart(result.reason)
      } else if (isFieldReason(result.reason)) {
        setAddressReason(result.reason)
      } else {
        setAlert(result.reason)
      }
    })

  const change = () =>
    run('account.email_change_failed', async () => {
      const push = await currentSubscription().catch(() => undefined)
      const result = await changeOwnEmail({
        data: {
          currentCode,
          newEmail,
          newCode,
          ...(push === undefined ? {} : { pushEndpoint: push.endpoint }),
        },
      })
      if (result.ok) {
        props.onChanged()
      } else if (result.code === 'current') {
        restart(result.reason)
      } else if (isFieldReason(result.reason)) {
        setCodeReason(result.reason)
      } else {
        setAlert(result.reason)
      }
    })

  const form = useForm({
    defaultValues: { newEmail: '' },
    validators: { onChange: emailOnly },
    onSubmit: async ({ value }) => {
      await sendNew(emailOnly.parse(value).newEmail)
    },
  })

  const complete = (code: string) => code.length === SIGN_IN_CODE.length
  const minutes = SIGN_IN_CODE.validSeconds / 60
  // An expired or used-up code is replaced with a new one.
  const codeDead = alert === 'code_expired' || alert === 'code_attempts_used'
  const alertBlock = alert === undefined ? null : <ReasonAlert reason={alert} />

  return (
    <Page width="form">
      <Box
        component="header"
        sx={{
          display: 'grid',
          gridTemplateColumns: '44px 1fr 44px',
          alignItems: 'center',
          px: 1.5,
          pt: 2,
          pb: 0.5,
        }}
      >
        <IconButton
          aria-label={m.account_email_back()}
          disabled={busy}
          onClick={props.onCancel}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M15 5 L8 12 L15 19" />
          </svg>
        </IconButton>
        <Typography
          variant="h3"
          component="h1"
          sx={{ fontSize: 18, textAlign: 'center' }}
        >
          {m.account_email_title()}
        </Typography>
      </Box>
      <Stack component="main" sx={{ gap: 2, px: 2.5, pt: 1.25, pb: 2.5 }}>
        {step === 'start' ? (
          <Stack sx={{ gap: 2 }}>
            <Typography>
              {m.account_email_current_is({ email: props.email })}
            </Typography>
            <Typography>{m.account_email_devices()}</Typography>
            {props.pendingInvitations > 0 ? (
              <Stack sx={{ gap: 0.5 }}>
                <Typography sx={{ fontWeight: 800 }}>
                  {m.account_email_invitations({
                    count: props.pendingInvitations,
                  })}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {m.account_email_invitations_hint()}{' '}
                  <Link href="/" sx={{ fontWeight: 800 }}>
                    {m.account_email_invitations_link()}
                  </Link>
                </Typography>
              </Stack>
            ) : null}
            <Typography variant="body2" color="text.secondary">
              {m.account_email_lost()} <SupportLink />
            </Typography>
            {alertBlock}
            <Button
              type="button"
              size="large"
              loading={busy}
              loadingPosition="start"
              onClick={() => {
                void sendCurrent()
              }}
              sx={{ minHeight: 56, fontSize: 17 }}
            >
              {m.account_email_send_current()}
            </Button>
          </Stack>
        ) : null}

        {step === 'current' ? (
          <Stack
            component="form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              if (complete(currentCode) && !busy) {
                void checkCurrent()
              }
            }}
            sx={{ gap: 1.75 }}
          >
            <Typography>
              {m.account_email_current_code_sent({
                email: props.email,
                minutes,
              })}
            </Typography>
            <CodeField
              label={m.account_email_current_code_label()}
              value={currentCode}
              reason={codeReason}
              disabled={busy}
              onChange={(value) => {
                setCurrentCode(value)
                setCodeReason(undefined)
              }}
            />
            {alertBlock}
            <Button
              type="submit"
              size="large"
              disabled={!complete(currentCode) || busy}
              loading={busy}
              loadingPosition="start"
              sx={{ minHeight: 56, fontSize: 17 }}
            >
              {m.account_email_continue()}
            </Button>
            <Button
              type="button"
              variant={codeDead ? 'contained' : 'outlined'}
              color={codeDead ? 'accent' : 'primary'}
              disabled={busy}
              onClick={() => {
                void sendCurrent()
              }}
            >
              {m.sign_in_resend()}
            </Button>
            <Typography variant="body2" color="text.secondary">
              {m.account_email_lost()} <SupportLink />
            </Typography>
          </Stack>
        ) : null}

        {step === 'address' ? (
          <Stack
            component="form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              void form.handleSubmit()
            }}
            sx={{ gap: 1.75 }}
          >
            <form.Field name="newEmail">
              {(field) => (
                <TextField
                  field={field}
                  label={m.account_email_address_label()}
                  placeholder={m.sign_in_email_placeholder()}
                  type="email"
                  autoComplete="email"
                  reason={addressReason}
                  slotProps={{ htmlInput: { inputMode: 'email' } }}
                  fullWidth
                />
              )}
            </form.Field>
            {alertBlock}
            <form.Subscribe selector={(s) => s.isSubmitting}>
              {(submitting) => (
                <Button
                  type="submit"
                  size="large"
                  loading={submitting}
                  loadingPosition="start"
                  sx={{ minHeight: 56, fontSize: 17 }}
                >
                  {m.account_email_address_send()}
                </Button>
              )}
            </form.Subscribe>
          </Stack>
        ) : null}

        {step === 'confirm' ? (
          <Stack
            component="form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              if (complete(newCode) && !busy) {
                void change()
              }
            }}
            sx={{ gap: 1.75 }}
          >
            <Typography>
              {m.account_email_new_code_sent({ email: newEmail, minutes })}
            </Typography>
            <CodeField
              label={m.account_email_new_code_label()}
              value={newCode}
              reason={codeReason}
              disabled={busy}
              onChange={(value) => {
                setNewCode(value)
                setCodeReason(undefined)
              }}
            />
            {alertBlock}
            <Button
              type="submit"
              size="large"
              disabled={!complete(newCode) || busy}
              loading={busy}
              loadingPosition="start"
              sx={{ minHeight: 56, fontSize: 17 }}
            >
              {m.account_email_confirm()}
            </Button>
            <Button
              type="button"
              variant={codeDead ? 'contained' : 'outlined'}
              color={codeDead ? 'accent' : 'primary'}
              disabled={busy}
              onClick={() => {
                void sendNew(newEmail)
              }}
            >
              {m.sign_in_resend()}
            </Button>
            <Button
              type="button"
              variant="text"
              disabled={busy}
              onClick={() => {
                form.setFieldValue('newEmail', newEmail)
                setAlert(undefined)
                setCodeReason(undefined)
                setStep('address')
              }}
              sx={{ alignSelf: 'center', textDecoration: 'underline' }}
            >
              {m.account_email_correct()}
            </Button>
          </Stack>
        ) : null}

        <Button
          type="button"
          variant="text"
          disabled={busy}
          onClick={props.onCancel}
          sx={{ alignSelf: 'center', textDecoration: 'underline' }}
        >
          {m.account_cancel()}
        </Button>
      </Stack>
    </Page>
  )
}
