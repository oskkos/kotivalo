// The band at the top of a read-only flat's details page (openspec: plus,
// "Read-only and covered flats in the app"): why it is read-only, and the
// choice of the active flat while it is open.
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { PlusLine } from '#/components/PlusMark'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { ChooseActiveFlatDialog } from './ChooseActiveFlatDialog'
import type { ChoiceFlat } from './standing'

export function ReadOnlyBand(props: {
  propertyId: string
  /** The flats to choose from; empty when the choice is closed. */
  choices: readonly ChoiceFlat[]
}) {
  const [open, setOpen] = useState(false)
  const canChoose = props.choices.some((flat) => flat.id === props.propertyId)
  return (
    <Stack
      component="section"
      aria-labelledby="read-only-band-title"
      sx={{
        gap: 1,
        p: 1.75,
        bgcolor: 'background.paper',
        border: `1.5px solid ${roles.line.late}`,
        borderRadius: `${String(radii.card)}px`,
      }}
    >
      <Typography id="read-only-band-title" variant="subtitle1" component="h2">
        {m.plus_band_title()}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {m.plus_band_text()}
      </Typography>
      <PlusLine>{m.plus_free_limit_plus()}</PlusLine>
      {canChoose ? (
        <Button
          color="primary"
          onClick={() => {
            setOpen(true)
          }}
          sx={{ alignSelf: 'flex-start' }}
        >
          {m.plus_choose_here()}
        </Button>
      ) : null}
      {open ? (
        <ChooseActiveFlatDialog
          flats={props.choices}
          selected={props.propertyId}
          open
          onClose={() => {
            setOpen(false)
          }}
        />
      ) : null}
    </Stack>
  )
}
