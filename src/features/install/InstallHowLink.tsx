// _Näin asennat Kotivalon_ under the push switch's "can't show notifications"
// note, on an iPhone or iPad only (spec: "A browser that can't receive push
// reminders"): there notifications need the installed app.
import Button from '@mui/material/Button'
import { useState } from 'react'
import { useDemo } from '#/components/use-demo'
import { useInstall } from '#/lib/install'
import { m } from '#/paraglide/messages.js'
import { InstallInstructionsDialog } from './InstallInstructionsDialog'
import { offerFor } from './offer'

export function InstallHowLink() {
  const state = useInstall()
  const demo = useDemo()
  const [open, setOpen] = useState(false)
  // The demo offers no installing.
  if (
    demo ||
    state === undefined ||
    offerFor(state, 'push-note').kind === 'none'
  ) {
    return null
  }
  return (
    <>
      <Button
        variant="text"
        onClick={() => {
          setOpen(true)
        }}
        sx={{ alignSelf: 'flex-start', px: 0 }}
      >
        {m.install_how_link()}
      </Button>
      <InstallInstructionsDialog
        open={open}
        onClose={() => {
          setOpen(false)
        }}
        inAppBrowser={state.inAppBrowser}
      />
    </>
  )
}
