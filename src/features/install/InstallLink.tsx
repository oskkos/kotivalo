// The sign-in page's quiet install link, under the email form (spec:
// "Offering to install on the sign-in page"). On an iPhone it is the best
// moment: the installed app keeps its own storage, so installing before
// signing in means signing in once. A link, not a card: nothing to dismiss.
import Button from '@mui/material/Button'
import { useState } from 'react'
import { promptInstall, useInstall } from '#/lib/install'
import { m } from '#/paraglide/messages.js'
import { InstallInstructionsDialog } from './InstallInstructionsDialog'
import { offerFor } from './offer'

export function InstallLink() {
  const state = useInstall()
  const [open, setOpen] = useState(false)
  if (state === undefined) {
    return null
  }
  const offer = offerFor(state, 'sign-in')
  if (offer.kind !== 'prompt' && offer.kind !== 'instructions') {
    return null
  }
  return (
    <>
      <Button
        variant="text"
        onClick={() => {
          if (offer.kind === 'prompt') {
            void promptInstall()
          } else {
            setOpen(true)
          }
        }}
        sx={{ alignSelf: 'center' }}
      >
        {m.install_link()}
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
