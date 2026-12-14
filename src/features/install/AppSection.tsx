// The account page's _Sovellus_ section, always there (spec: "The app section
// on the account page"): what installing gives and how, by device, or that
// Kotivalo already runs installed. Its content appears after hydration; the
// heading is rendered on the server too, so the page doesn't jump.
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId, useState } from 'react'
import { installGuideUrl } from '#/lib/guide'
import { promptInstall, useInstall } from '#/lib/install'
import { m } from '#/paraglide/messages.js'
import { getLocale } from '#/paraglide/runtime.js'
import { InstallInstructionsDialog } from './InstallInstructionsDialog'
import { offerFor, type Offer } from './offer'
import { QrCode } from './QrCode'

function Body(props: { offer: Offer; onInstructions: () => void }) {
  const { offer } = props
  switch (offer.kind) {
    case 'none':
      return null
    case 'installed':
      return <Typography>{m.install_app_installed()}</Typography>
    case 'prompt':
      return (
        <>
          <Typography variant="body2" color="text.secondary">
            {m.install_app_text()}
          </Typography>
          <Button
            onClick={() => {
              void promptInstall()
            }}
            sx={{ alignSelf: 'flex-start' }}
          >
            {m.install_app_button()}
          </Button>
        </>
      )
    case 'menu-hint':
      return (
        <>
          <Typography variant="body2" color="text.secondary">
            {m.install_app_text()}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {m.install_app_menu_hint()}
          </Typography>
        </>
      )
    case 'instructions':
      return (
        <>
          <Typography variant="body2" color="text.secondary">
            {m.install_app_text_ios()}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {m.install_app_ios_note()}
          </Typography>
          <Button
            onClick={props.onInstructions}
            sx={{ alignSelf: 'flex-start' }}
          >
            {m.install_show_steps()}
          </Button>
        </>
      )
    case 'qr':
      return (
        <>
          <Stack
            direction="row"
            sx={{ gap: 1.75, alignItems: 'center', flexWrap: 'wrap' }}
          >
            <QrCode size={120} />
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ flex: '1 1 12rem' }}
            >
              {m.install_qr_text()}
            </Typography>
          </Stack>
          {offer.prompt ? (
            <Button
              variant="outlined"
              onClick={() => {
                void promptInstall()
              }}
              sx={{ alignSelf: 'flex-start' }}
            >
              {m.install_app_button_computer()}
            </Button>
          ) : null}
        </>
      )
  }
}

export function AppSection() {
  const headingId = useId()
  const state = useInstall()
  const [open, setOpen] = useState(false)
  const offer: Offer =
    state === undefined ? { kind: 'none' } : offerFor(state, 'account')
  return (
    <Stack component="section" aria-labelledby={headingId} sx={{ gap: 1 }}>
      <Typography id={headingId} variant="h3" component="h2">
        {m.install_app_title()}
      </Typography>
      <Body
        offer={offer}
        onInstructions={() => {
          setOpen(true)
        }}
      />
      {offer.kind === 'none' || offer.kind === 'installed' ? null : (
        <Typography variant="body2">
          <Link
            href={installGuideUrl(getLocale())}
            target="_blank"
            rel="noopener"
            sx={{ fontWeight: 800 }}
          >
            {m.install_guide_link()}
          </Link>
        </Typography>
      )}
      <InstallInstructionsDialog
        open={open}
        onClose={() => {
          setOpen(false)
        }}
        inAppBrowser={state?.inAppBrowser ?? false}
      />
    </Stack>
  )
}
