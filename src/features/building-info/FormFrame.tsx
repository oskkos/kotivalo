// The frame of the building info's forms: a header with a close button and
// the title, the fields, and the save button fixed at the bottom, as on the
// flat's own form (openspec: building-info, "Adding a building contact").
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode, SyntheticEvent } from 'react'
import { Page } from '#/components/Page'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'

interface Props {
  title: string
  saveLabel: string
  submitting: boolean
  onSubmit: () => void
  onClose: () => void
  children: ReactNode
}

function CloseIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M6 6 L18 18 M18 6 L6 18" />
    </svg>
  )
}

export function FormFrame(props: Props) {
  return (
    <Page
      width="form"
      component="form"
      noValidate
      onSubmit={(event: SyntheticEvent) => {
        event.preventDefault()
        props.onSubmit()
      }}
    >
      <Box
        component="header"
        sx={{
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'center',
          px: 1.5,
          pt: 2,
          pb: 0.5,
        }}
      >
        <IconButton
          aria-label={m.building_close()}
          onClick={props.onClose}
          sx={{ justifySelf: 'start' }}
        >
          <CloseIcon />
        </IconButton>
        <Typography
          variant="h3"
          component="h1"
          sx={{ textAlign: 'center', fontSize: 18 }}
        >
          {props.title}
        </Typography>
      </Box>
      <Stack component="main" sx={{ flex: 1, gap: 2, px: 2.5, pt: 1, pb: 2.5 }}>
        {props.children}
      </Stack>
      <Box
        component="footer"
        sx={{
          position: 'sticky',
          bottom: 0,
          zIndex: 2,
          px: 2.5,
          pt: 1.5,
          pb: 'calc(28px + env(safe-area-inset-bottom))',
          bgcolor: 'background.default',
          borderTop: `1px solid ${roles.line.card}`,
        }}
      >
        <Button
          type="submit"
          size="large"
          fullWidth
          loading={props.submitting}
          loadingPosition="start"
          sx={{ minHeight: 56, fontSize: 17 }}
        >
          {props.submitting ? m.building_saving() : props.saveLabel}
        </Button>
      </Box>
    </Page>
  )
}
