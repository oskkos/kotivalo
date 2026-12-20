// The header of a tenancy's page: the back button, the title and the flat's
// address (Design canvas: Vuokrasuhde).
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { m } from '#/paraglide/messages.js'

function BackIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 5 L8 12 L15 19" />
    </svg>
  )
}

export function TenancyHeader(props: { address: string; onBack: () => void }) {
  return (
    <Box
      component="header"
      sx={{
        display: 'grid',
        gridTemplateColumns: '44px 1fr 44px',
        alignItems: 'center',
        px: 1.5,
        pt: 2,
        pb: 0.5,
      }}
    >
      <IconButton aria-label={m.tenancy_back()} onClick={props.onBack}>
        <BackIcon />
      </IconButton>
      <Stack sx={{ alignItems: 'center', minWidth: 0 }}>
        <Typography
          variant="h3"
          component="h1"
          sx={{ fontSize: 18, textAlign: 'center' }}
        >
          {m.tenancy_title()}
        </Typography>
        <Typography variant="body2" color="text.secondary" noWrap>
          {props.address}
        </Typography>
      </Stack>
    </Box>
  )
}
