// The header of a flat's page: the back button, the title and a line under it,
// such as the address. From 1200 px the menu beside the page does the back
// button's work (openspec: navigation, "A flat's pages in a menu on wide
// screens"), so the title is on the left there, with room for the page's
// actions on the right.
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

export function FlatPageHeader(props: {
  title: string
  /** The title from 1200 px, where it differs. */
  wideTitle?: string
  /** Under the title; left out on a page without one. */
  line?: string
  backLabel: string
  onBack: () => void
  /** On the right from 1200 px only; a narrower window has its own place. */
  wideActions?: ReactNode
}) {
  const { title, wideTitle = title } = props
  // CSS shows one of two titles, so the server renders both.
  const titles =
    wideTitle === title
      ? [{ text: title, display: undefined }]
      : [
          { text: title, display: { lg: 'none' } },
          { text: wideTitle, display: { xs: 'none', lg: 'block' } },
        ]
  return (
    <Box
      component="header"
      sx={{
        display: { xs: 'grid', lg: 'flex' },
        gridTemplateColumns: '44px 1fr 44px',
        alignItems: 'center',
        gap: { lg: 2 },
        px: { xs: 1.5, lg: 2.5 },
        pt: 2,
        pb: { xs: 0.5, lg: 1 },
      }}
    >
      <IconButton
        aria-label={props.backLabel}
        onClick={props.onBack}
        sx={{ display: { lg: 'none' } }}
      >
        <svg
          width={24}
          height={24}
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
      <Stack
        sx={{
          alignItems: { xs: 'center', lg: 'flex-start' },
          minWidth: 0,
          // The title keeps its width beside the actions, which wrap in what
          // is left; only a long address is cut.
          flex: { lg: '1 0 auto' },
          maxWidth: { lg: props.wideActions === undefined ? '100%' : '60%' },
        }}
      >
        {titles.map(({ text, display }) => (
          <Typography
            key={text}
            variant="h3"
            component="h1"
            sx={{
              display,
              fontSize: { xs: 18, lg: 28 },
              textAlign: { xs: 'center', lg: 'left' },
            }}
          >
            {text}
          </Typography>
        ))}
        {props.line === undefined ? null : (
          <Typography
            variant="body2"
            color="text.secondary"
            noWrap
            sx={{ maxWidth: '100%' }}
          >
            {props.line}
          </Typography>
        )}
      </Stack>
      {props.wideActions === undefined ? null : (
        <Box
          sx={{
            display: { xs: 'none', lg: 'flex' },
            alignItems: 'center',
            justifyContent: 'flex-end',
            ml: 'auto',
            flexWrap: 'wrap',
            gap: 1.5,
          }}
        >
          {props.wideActions}
        </Box>
      )}
    </Box>
  )
}
