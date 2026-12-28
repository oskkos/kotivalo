// An item's details beside its list from 1200 px, and the whole page without
// the list below it (openspec: transactions, "An entry's details beside the
// entries on wide screens"; documents, "A document beside the documents on
// wide screens"; rent-payments, "The rent payments as a table on wide
// screens"). The item's route renders its list's page with this in it.
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'

/** The title's id, which names the panel. */
const TITLE_ID = 'details-title'

/** Give it the item's id as its `key`, so nothing stays from the previous one. */
export function DetailsPanel(props: { children: ReactNode }) {
  return (
    <Stack
      component="section"
      aria-labelledby={TITLE_ID}
      sx={{
        flex: { xs: 1, lg: 'none' },
        minWidth: 0,
        position: { lg: 'sticky' },
        top: { lg: 16 },
        // The panel scrolls by itself when it is taller than the window.
        maxHeight: { lg: 'calc(100dvh - 32px)' },
        overflowY: { lg: 'auto' },
        bgcolor: { lg: 'background.paper' },
        border: { lg: `1px solid ${roles.line.card}` },
        borderRadius: { lg: `${String(radii.card)}px` },
      }}
    >
      {props.children}
    </Stack>
  )
}

const BACK = 'M15 5 L8 12 L15 19'
const CLOSE = 'M6 6 L18 18 M18 6 L6 18'

function Icon(props: { path: string }) {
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
      <path d={props.path} />
    </svg>
  )
}

/** The panel's title, with a back button on a phone and a close button beside the list. */
export function DetailsHeader(props: {
  title: string
  /** Under the title, such as the tenant. */
  line?: string
  backLabel: string
  closeLabel: string
  onBack: () => void
  /** Closes the panel; the list beside it stays where it is scrolled. */
  onClose: () => void
}) {
  return (
    <Box
      component="header"
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '44px 1fr 44px', lg: '1fr 44px' },
        alignItems: 'center',
        px: 1.5,
        pt: 2,
        pb: 0.5,
      }}
    >
      <IconButton
        aria-label={props.backLabel}
        onClick={props.onBack}
        sx={{ display: { lg: 'none' } }}
      >
        <Icon path={BACK} />
      </IconButton>
      <Stack
        sx={{
          alignItems: { xs: 'center', lg: 'flex-start' },
          pl: { lg: 1 },
          minWidth: 0,
        }}
      >
        <Typography
          id={TITLE_ID}
          variant="h3"
          component="h1"
          sx={{
            maxWidth: '100%',
            fontSize: 18,
            textAlign: { xs: 'center', lg: 'left' },
            // A long name is cut on a phone and wraps in the panel.
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: { xs: 'nowrap', lg: 'normal' },
            overflowWrap: 'anywhere',
          }}
        >
          {props.title}
        </Typography>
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
      <IconButton
        aria-label={props.closeLabel}
        onClick={props.onClose}
        sx={{ display: { xs: 'none', lg: 'inline-flex' } }}
      >
        <Icon path={CLOSE} />
      </IconButton>
    </Box>
  )
}
