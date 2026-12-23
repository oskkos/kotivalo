// /account/delete: deleting one's own account (openspec: account-deletion).
// What goes and what stays, then the emailed code that confirms it. A page,
// not a dialog: two lists and a code step are too long for one.
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId, useState } from 'react'
import { Page } from '#/components/Page'
import { ReasonAlert } from '#/components/ReasonAlert'
import { CodeField } from '#/features/authentication/CodeField'
import type { SubscriptionView } from '#/features/plus-subscription/subscription.server'
import { clientLog } from '#/lib/client-log'
import { failureReason } from '#/lib/network-error'
import { personName } from '#/lib/person-name'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { SIGN_IN_CODE } from '#/server/auth/auth'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import { DATA_SECTION_ID } from './data-section-id'
import { deleteOwnAccount, requestAccountDeletionCode } from './functions'

interface Props {
  /** The address the code goes to. */
  email: string
  /** Street addresses of the flats that go with the account. */
  deleted: readonly string[]
  /** Street addresses of the flats that stay with other people. */
  staying: readonly string[]
  /** The user's paid subscription, which ends with the account. */
  subscription?: Pick<SubscriptionView, 'canWithdraw'> | null
  onCancel: () => void
  /** The account is gone: leave for the sign-in page. */
  onDeleted: () => void
}

function FlatList(props: {
  title: string
  text: string
  flats: readonly string[]
}) {
  const headingId = useId()
  return (
    <Stack
      component="section"
      aria-labelledby={headingId}
      sx={{
        gap: 0.75,
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.card)}px`,
        p: 2,
      }}
    >
      <Typography id={headingId} variant="h3" component="h2">
        {props.title}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {props.text}
      </Typography>
      <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
        {props.flats.map((address) => (
          <Typography component="li" key={address} sx={{ fontWeight: 800 }}>
            {address}
          </Typography>
        ))}
      </Box>
    </Stack>
  )
}

export function DeleteAccountPage(props: Props) {
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const [fieldReason, setFieldReason] = useState<FieldReason>()
  const [alert, setAlert] = useState<AlertReason>()
  const [busy, setBusy] = useState<'send' | 'delete'>()

  async function sendCode() {
    setBusy('send')
    setAlert(undefined)
    setFieldReason(undefined)
    try {
      const result = await requestAccountDeletionCode()
      if (result.ok) {
        setCode('')
        setSent(true)
      } else {
        setAlert(result.reason)
      }
    } catch (error) {
      clientLog.error('account.deletion_code_request_failed', {}, error)
      setAlert(failureReason(error))
    } finally {
      setBusy(undefined)
    }
  }

  async function remove() {
    setBusy('delete')
    setAlert(undefined)
    setFieldReason(undefined)
    try {
      const result = await deleteOwnAccount({ data: { code } })
      if (result.ok) {
        props.onDeleted()
        return
      }
      if (result.reason === 'code_wrong' || result.reason === 'code_invalid') {
        setFieldReason(result.reason)
      } else {
        setAlert(result.reason as AlertReason)
      }
    } catch (error) {
      clientLog.error('account.deletion_failed', {}, error)
      setAlert(failureReason(error))
    } finally {
      setBusy(undefined)
    }
  }

  const complete = code.length === SIGN_IN_CODE.length
  // An expired or used-up code is replaced with a new one.
  const codeDead = alert === 'code_expired' || alert === 'code_attempts_used'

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
          aria-label={m.account_delete_back()}
          disabled={busy === 'delete'}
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
          {m.account_delete_title()}
        </Typography>
      </Box>
      <Stack component="main" sx={{ gap: 2, px: 2.5, pt: 1.25, pb: 2.5 }}>
        <Typography>{m.account_delete_intro()}</Typography>
        {props.deleted.length > 0 ? (
          <FlatList
            title={m.account_delete_goes_title()}
            text={m.account_delete_goes_text()}
            flats={props.deleted}
          />
        ) : null}
        {props.staying.length > 0 ? (
          <FlatList
            title={m.account_delete_stays_title()}
            text={m.account_delete_stays_text({ name: personName(null) })}
            flats={props.staying}
          />
        ) : null}
        {props.subscription ? (
          <Typography>
            {m.account_delete_subscription()}{' '}
            {props.subscription.canWithdraw ? (
              <>
                {m.account_delete_subscription_withdraw()}{' '}
                <Link href="/plus/withdraw" sx={{ fontWeight: 800 }}>
                  {m.plus_withdraw()}
                </Link>
              </>
            ) : null}
          </Typography>
        ) : null}
        <Typography variant="body2" color="text.secondary">
          {m.account_delete_download_text()}{' '}
          <Link href={`/account#${DATA_SECTION_ID}`} sx={{ fontWeight: 800 }}>
            {m.data_export_title()}
          </Link>
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {m.account_delete_backup()}
        </Typography>
        {sent ? (
          <Stack
            component="form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              if (complete && busy === undefined) {
                void remove()
              }
            }}
            sx={{ gap: 1.75 }}
          >
            <Typography>
              {m.account_delete_code_sent({
                email: props.email,
                minutes: SIGN_IN_CODE.validSeconds / 60,
              })}
            </Typography>
            <CodeField
              label={m.account_delete_code_label()}
              value={code}
              reason={fieldReason}
              disabled={busy !== undefined}
              onChange={(value) => {
                setCode(value)
                setFieldReason(undefined)
              }}
            />
            {alert === undefined ? null : <ReasonAlert reason={alert} />}
            <Button
              type="submit"
              color="error"
              size="large"
              disabled={!complete || busy !== undefined}
              loading={busy === 'delete'}
              loadingPosition="start"
              sx={{ minHeight: 56, fontSize: 17 }}
            >
              {m.account_delete_confirm()}
            </Button>
            <Button
              type="button"
              variant={codeDead ? 'contained' : 'outlined'}
              color={codeDead ? 'accent' : 'primary'}
              disabled={busy !== undefined}
              loading={busy === 'send'}
              onClick={() => {
                void sendCode()
              }}
            >
              {m.sign_in_resend()}
            </Button>
          </Stack>
        ) : (
          <Stack sx={{ gap: 1.75 }}>
            {alert === undefined ? null : <ReasonAlert reason={alert} />}
            <Button
              type="button"
              size="large"
              loading={busy === 'send'}
              loadingPosition="start"
              onClick={() => {
                void sendCode()
              }}
              sx={{ minHeight: 56, fontSize: 17 }}
            >
              {m.account_delete_send_code()}
            </Button>
          </Stack>
        )}
        <Button
          type="button"
          variant="text"
          disabled={busy === 'delete'}
          onClick={props.onCancel}
          sx={{ alignSelf: 'center', textDecoration: 'underline' }}
        >
          {m.account_cancel()}
        </Button>
      </Stack>
    </Page>
  )
}
