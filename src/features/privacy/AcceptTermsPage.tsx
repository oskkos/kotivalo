// /accept-terms: asks a signed-in user to accept the current terms of use
// (openspec: privacy, "Accepting a new version of the terms"). Shown instead
// of any other page for those who signed up before the terms existed and
// for everyone after a new version. The account page stays open, so someone
// who doesn't accept can still download their data, withdraw from a purchase
// and delete their account.
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { Logo } from '#/components/Logo'
import { Page } from '#/components/Page'
import { ReasonAlert } from '#/components/ReasonAlert'
import { clientLog } from '#/lib/client-log'
import { failureReason } from '#/lib/network-error'
import type { AlertReason } from '#/lib/reasons'
import { supportAddress } from '#/lib/support'
import { m } from '#/paraglide/messages.js'
import { getLocale } from '#/paraglide/runtime.js'
import { acceptTerms } from './functions'
import { LegalLinks } from './LegalLinks'

interface Props {
  /** This page with its `?redirect=`, for the back link of the terms. */
  from: string
  onAccepted: () => void
}

export function AcceptTermsPage({ from, onAccepted }: Props) {
  const [busy, setBusy] = useState(false)
  const [alert, setAlert] = useState<AlertReason>()

  const accept = async () => {
    setBusy(true)
    setAlert(undefined)
    try {
      await acceptTerms()
      onAccepted()
    } catch (error) {
      clientLog.error('privacy.terms_accept_failed', {}, error)
      setAlert(failureReason(error))
      setBusy(false)
    }
  }

  return (
    <Page width="form">
      <Stack component="header" sx={{ gap: 0.25, px: 2.5, pt: 7 }}>
        <Logo />
        <Typography variant="body2" color="text.secondary">
          {m.app_tagline()}
        </Typography>
      </Stack>
      <Stack component="main" sx={{ gap: 1.75, px: 2.5, pt: 3.5, pb: 3 }}>
        <Typography variant="h1">{m.accept_terms_title()}</Typography>
        <Typography>{m.accept_terms_text()}</Typography>
        <LegalLinks from={from} />
        {alert === undefined ? null : <ReasonAlert reason={alert} />}
        <Button
          size="large"
          loading={busy}
          loadingPosition="start"
          onClick={() => {
            void accept()
          }}
          sx={{ minHeight: 56, fontSize: 17 }}
        >
          {m.accept_terms_button()}
        </Button>
        <Stack sx={{ gap: 0.5 }}>
          <Typography variant="body2" color="text.secondary">
            {m.accept_terms_decline()}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {m.accept_terms_plus({ address: supportAddress(getLocale()) })}
          </Typography>
          <Button
            variant="text"
            href="/account"
            sx={{ alignSelf: 'flex-start' }}
          >
            {m.accept_terms_account_link()}
          </Button>
        </Stack>
      </Stack>
    </Page>
  )
}
