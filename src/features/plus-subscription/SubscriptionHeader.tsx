// The top of the subscription's pages: the way back and the title.
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'

export function SubscriptionHeader(props: {
  title: string
  back: string
  onBack: () => void
}) {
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
      <IconButton aria-label={props.back} onClick={props.onBack}>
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
      </IconButton>
      <Typography
        variant="h3"
        component="h1"
        sx={{ fontSize: 18, textAlign: 'center' }}
      >
        {props.title}
      </Typography>
    </Box>
  )
}
