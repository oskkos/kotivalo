// "Asunto": the flat selector, in the look of the person selector (openspec:
// statistics, "Choosing the flat in the statistics"): a button that opens a
// bottom sheet with All flats and each flat by street address.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Drawer from '@mui/material/Drawer'
import FormControlLabel from '@mui/material/FormControlLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId, useState } from 'react'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'

const ALL = 'all'

export function FlatChoice(props: {
  flats: { propertyId: string; streetAddress: string }[]
  /** The chosen flat's id; undefined for all flats. */
  chosen: string | undefined
  onChoose: (propertyId: string | undefined) => void
}) {
  const [open, setOpen] = useState(false)
  const titleId = useId()
  const current =
    props.flats.find((flat) => flat.propertyId === props.chosen)
      ?.streetAddress ?? m.statistics_flat_all()
  return (
    <>
      <ButtonBase
        onClick={() => {
          setOpen(true)
        }}
        aria-haspopup="dialog"
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 1,
          width: '100%',
          minHeight: 48,
          bgcolor: 'background.paper',
          border: `1px solid ${roles.line.card}`,
          borderRadius: `${String(radii.tile)}px`,
          px: 2,
          py: 1,
          fontFamily: 'inherit',
          textAlign: 'left',
        }}
      >
        <Stack>
          <Typography
            component="span"
            sx={{ fontSize: 12, fontWeight: 800, color: 'text.secondary' }}
          >
            {m.statistics_flat_label()}
          </Typography>
          <Typography component="span" sx={{ fontSize: 15, fontWeight: 900 }}>
            {current}
          </Typography>
        </Stack>
        <Box sx={{ display: 'flex', color: 'text.secondary' }}>
          <svg
            width={20}
            height={20}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 9 L12 15 L18 9" />
          </svg>
        </Box>
      </ButtonBase>
      <Drawer
        anchor="bottom"
        open={open}
        onClose={() => {
          setOpen(false)
        }}
        slotProps={{ paper: { 'aria-labelledby': titleId, role: 'dialog' } }}
      >
        <Stack sx={{ px: 2.5, pt: 2.5, pb: 3, gap: 1.5 }}>
          <Typography
            id={titleId}
            component="h2"
            sx={{ fontSize: 19, fontWeight: 900 }}
          >
            {m.statistics_flat_sheet_title()}
          </Typography>
          <RadioGroup
            value={props.chosen ?? ALL}
            onChange={(event) => {
              const value = event.target.value
              setOpen(false)
              props.onChoose(value === ALL ? undefined : value)
            }}
          >
            {[
              { value: ALL, label: m.statistics_flat_all() },
              ...props.flats.map((flat) => ({
                value: flat.propertyId,
                label: flat.streetAddress,
              })),
            ].map((option) => (
              <FormControlLabel
                key={option.value}
                value={option.value}
                control={<Radio />}
                label={
                  <Typography component="span" sx={{ fontWeight: 900 }}>
                    {option.label}
                  </Typography>
                }
                sx={{ minHeight: 56, m: 0 }}
              />
            ))}
          </RadioGroup>
          <Button
            variant="outlined"
            onClick={() => {
              setOpen(false)
            }}
          >
            {m.year_summary_holder_sheet_close()}
          </Button>
        </Stack>
      </Drawer>
    </>
  )
}
