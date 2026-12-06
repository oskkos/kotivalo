// The card above the flats while the user has to choose their active flat
// (openspec: plus, "Choosing the active flat").
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { ChooseActiveFlatDialog } from './ChooseActiveFlatDialog'
import type { ChoiceFlat } from './standing'

export function ChooseActiveFlatCard(props: { flats: readonly ChoiceFlat[] }) {
  const [open, setOpen] = useState(false)
  return (
    <Stack
      component="section"
      aria-labelledby="choose-active-flat-card-title"
      sx={{
        gap: 1,
        p: 1.75,
        bgcolor: roles.tint.yellow,
        borderRadius: `${String(radii.card)}px`,
      }}
    >
      <Typography
        id="choose-active-flat-card-title"
        variant="subtitle1"
        component="h2"
      >
        {m.plus_choose_title()}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {m.plus_choose_text()}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {m.plus_choose_final()}
      </Typography>
      <Button
        color="primary"
        onClick={() => {
          setOpen(true)
        }}
        sx={{ alignSelf: 'flex-start' }}
      >
        {m.plus_choose_open()}
      </Button>
      {open ? (
        <ChooseActiveFlatDialog
          flats={props.flats}
          open
          onClose={() => {
            setOpen(false)
          }}
        />
      ) : null}
    </Stack>
  )
}
