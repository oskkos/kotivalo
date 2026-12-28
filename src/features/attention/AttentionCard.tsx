// The card Vaatii huomiota in the flats list's right column, from 1200 px
// (openspec: attention, "The attention card on wide screens"). Below that the
// row and its dialog show the same list.
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId } from 'react'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { AttentionList } from './AttentionList'
import type { AttentionItem } from './items'

export function AttentionCard(props: { items: readonly AttentionItem[] }) {
  const titleId = useId()
  return (
    <Stack
      component="section"
      aria-labelledby={titleId}
      sx={{
        display: { xs: 'none', lg: 'flex' },
        gap: 1.25,
        p: 2,
        bgcolor: 'tint.yellow',
        border: `1px solid ${roles.line.yellow}`,
        borderRadius: `${String(radii.card)}px`,
      }}
    >
      <Typography id={titleId} variant="h3" component="h2">
        {m.attention_title()}
      </Typography>
      <AttentionList items={props.items} />
    </Stack>
  )
}
