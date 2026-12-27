// The install card after the flats (spec: "The install card on the flats
// list"). Rendered only after hydration and only below the flats, so it never
// pushes the list down when it appears. On a computer it shows the QR code
// instead of a button: receipts are photographed with the phone.
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useDemo } from '#/components/use-demo'
import { isoDateInFinland } from '#/lib/dates'
import { promptInstall, useInstall } from '#/lib/install'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { readDismissal, storeDismissal } from './dismissal'
import { InstallInstructionsDialog } from './InstallInstructionsDialog'
import { dismissalOver, offerFor } from './offer'
import { QrCode } from './QrCode'

export function InstallCard() {
  const state = useInstall()
  const demo = useDemo()
  const [closed, setClosed] = useState(false)
  const [open, setOpen] = useState(false)
  const [today] = useState(() => isoDateInFinland(new Date()))
  const [dismissed] = useState(readDismissal)
  // The demo offers no installing.
  if (demo || state === undefined || closed) {
    return null
  }
  const offer = offerFor(state, 'flats')
  if (offer.kind === 'none') {
    return null
  }
  if (dismissed !== undefined && !dismissalOver(dismissed, today)) {
    return null
  }
  const text =
    offer.kind === 'qr'
      ? m.install_card_text_computer()
      : offer.kind === 'instructions'
        ? m.install_card_text_ios()
        : m.install_card_text_prompt()
  return (
    <Stack
      component="section"
      aria-labelledby="install-card-title"
      sx={{
        gap: 1.25,
        p: 1.75,
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.card)}px`,
      }}
    >
      <Typography id="install-card-title" variant="subtitle1" component="h2">
        {m.install_card_title()}
      </Typography>
      <Stack
        direction="row"
        sx={{ gap: 1.75, alignItems: 'center', flexWrap: 'wrap' }}
      >
        {offer.kind === 'qr' ? <QrCode size={120} /> : null}
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ flex: '1 1 12rem' }}
        >
          {text}
        </Typography>
      </Stack>
      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
        {offer.kind === 'prompt' ? (
          <Button
            color="primary"
            onClick={() => {
              void promptInstall()
            }}
          >
            {m.install_start()}
          </Button>
        ) : null}
        {offer.kind === 'instructions' ? (
          <Button
            color="primary"
            onClick={() => {
              setOpen(true)
            }}
          >
            {m.install_show_steps()}
          </Button>
        ) : null}
        <Button
          variant="text"
          color="inherit"
          onClick={() => {
            storeDismissal(today)
            setClosed(true)
          }}
        >
          {m.install_not_now()}
        </Button>
      </Stack>
      <InstallInstructionsDialog
        open={open}
        onClose={() => {
          setOpen(false)
        }}
        inAppBrowser={state.inAppBrowser}
      />
    </Stack>
  )
}
