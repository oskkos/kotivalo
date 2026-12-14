// How to install Kotivalo on an iPhone or iPad, where Safari offers no
// install dialog of its own (spec: "Install instructions for iPhone and
// iPad"). The steps name Apple's own labels; the icons are drawn like
// Safari's, because the user looks for the icon, not the word.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'
import { NavIcon } from '#/components/nav-items'
import { installGuideUrl } from '#/lib/guide'
import { m } from '#/paraglide/messages.js'
import { getLocale } from '#/paraglide/runtime.js'

interface Props {
  open: boolean
  onClose: () => void
  /** The page is open in a browser inside another app (Gmail, Facebook). */
  inAppBrowser: boolean
}

function ShareIcon() {
  return (
    <NavIcon>
      <path d="M12 3 V15" />
      <path d="M8 7 L12 3 L16 7" />
      <path d="M8.5 10 H6 V21 H18 V10 H15.5" />
    </NavIcon>
  )
}

function AddIcon() {
  return (
    <NavIcon>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M12 8.5 V15.5 M8.5 12 H15.5" />
    </NavIcon>
  )
}

function HomeIcon() {
  return (
    <NavIcon>
      <rect x="4" y="4" width="7" height="7" rx="2" />
      <rect x="13" y="4" width="7" height="7" rx="2" />
      <rect x="4" y="13" width="7" height="7" rx="2" />
      <rect x="13" y="13" width="7" height="7" rx="2" />
    </NavIcon>
  )
}

function Step(props: { icon: ReactNode; children: string }) {
  return (
    <Stack
      component="li"
      direction="row"
      sx={{ gap: 1.5, alignItems: 'center' }}
    >
      <Box
        sx={{
          display: 'grid',
          placeItems: 'center',
          flex: 'none',
          width: 40,
          height: 40,
          borderRadius: 2,
          bgcolor: 'tint.lavender',
          color: 'text.primary',
        }}
      >
        {props.icon}
      </Box>
      <Typography>{props.children}</Typography>
    </Stack>
  )
}

export function InstallInstructionsDialog(props: Props) {
  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      aria-labelledby="install-instructions-title"
    >
      <DialogTitle
        id="install-instructions-title"
        sx={{ fontSize: 20, fontWeight: 900, lineHeight: 1.3 }}
      >
        {m.install_dialog_title()}
      </DialogTitle>
      <DialogContent>
        <Stack sx={{ gap: 2 }}>
          {props.inAppBrowser ? (
            <Typography>{m.install_dialog_in_app()}</Typography>
          ) : null}
          <Stack
            component="ol"
            sx={{ gap: 1.5, m: 0, p: 0, listStyle: 'none' }}
          >
            <Step icon={<ShareIcon />}>{m.install_dialog_step_share()}</Step>
            <Step icon={<AddIcon />}>{m.install_dialog_step_add()}</Step>
            <Step icon={<HomeIcon />}>{m.install_dialog_step_open()}</Step>
          </Stack>
          <Typography sx={{ color: 'text.secondary' }}>
            {m.install_dialog_sign_in_again()}
          </Typography>
          <Link
            href={installGuideUrl(getLocale())}
            target="_blank"
            rel="noopener"
            sx={{ fontWeight: 800 }}
          >
            {m.install_guide_link()}
          </Link>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button variant="text" color="inherit" onClick={props.onClose}>
          {m.install_dialog_close()}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
