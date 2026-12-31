// The account page's row that opens what is new (openspec: whats-new, "What is
// new on the account page").
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Link } from '@tanstack/react-router'
import { NewsDot, NewsText } from '#/components/NewsDot'
import { useHasNews } from '#/components/use-news'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import { ENTRIES, type ListedEntry } from './entries'
import { textsOf } from './texts'

export function WhatsNewRow({
  entries = ENTRIES,
}: {
  entries?: readonly ListedEntry[]
}) {
  const news = useHasNews()
  const newest = entries.find((entry) => entry.size === 'big')
  return (
    <ButtonBase
      component={Link}
      to="/account/whats-new"
      sx={{
        justifyContent: 'space-between',
        gap: 1.5,
        width: '100%',
        textAlign: 'left',
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.card)}px`,
        fontFamily: 'inherit',
        px: 2,
        py: 1.5,
      }}
    >
      <Stack component="span" sx={{ minWidth: 0 }}>
        <Stack
          component="span"
          direction="row"
          sx={{ alignItems: 'center', gap: 1.25 }}
        >
          <Typography component="span" sx={{ fontWeight: 900 }}>
            {m.whats_new_title()}
            {news ? <NewsText /> : null}
          </Typography>
          {news ? <NewsDot inline /> : null}
        </Stack>
        {newest ? (
          <Typography component="span" variant="body2" color="text.secondary">
            {textsOf(newest.id).title?.()}
          </Typography>
        ) : null}
      </Stack>
      <Box
        component="svg"
        viewBox="0 0 24 24"
        aria-hidden="true"
        sx={{ width: 20, height: 20, flexShrink: 0, color: 'text.secondary' }}
      >
        <path
          d="M9 5 L16 12 L9 19"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Box>
    </ButtonBase>
  )
}
