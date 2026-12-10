// The flat details page's section *Viimeisimmät muutokset* (openspec:
// change-history, "The latest changes on the flat details page"): the five
// latest changes and *Näytä kaikki*, or the card that says the change history
// comes with Kotivalo Plus, on a flat Plus doesn't cover.
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import { PlusLine } from '#/components/PlusMark'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import { ChangeList } from './ChangeList'
import type { ChangeView } from './view'

const TextLink = createLink(Link)

const card = {
  bgcolor: 'background.paper',
  border: `1px solid ${roles.line.card}`,
  borderRadius: `${String(radii.card)}px`,
} as const

/** The card of a flat no one's Plus covers. */
export function ChangeHistoryPlusCard() {
  return (
    <Stack
      component="section"
      aria-labelledby="changes-title"
      sx={{ gap: 0.75 }}
    >
      <Typography
        id="changes-title"
        variant="h3"
        component="h2"
        sx={{ fontSize: 15 }}
      >
        {m.change_page_title()}
      </Typography>
      <Stack sx={{ ...card, px: 2, py: 1.75 }}>
        <PlusLine>{m.change_plus_line()}</PlusLine>
      </Stack>
    </Stack>
  )
}

export function LatestChanges(props: {
  propertyId: string
  changes: readonly ChangeView[]
}) {
  return (
    <Stack
      component="section"
      aria-labelledby="changes-title"
      sx={{ gap: 0.75 }}
    >
      <Stack
        direction="row"
        sx={{ justifyContent: 'space-between', alignItems: 'center' }}
      >
        <Typography
          id="changes-title"
          variant="h3"
          component="h2"
          sx={{ fontSize: 15 }}
        >
          {m.change_section_title()}
        </Typography>
        <TextLink
          to="/properties/$propertyId/changes"
          params={{ propertyId: props.propertyId }}
          sx={{
            minHeight: 44,
            minWidth: 44,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            fontWeight: 800,
          }}
        >
          {m.change_show_all()}
        </TextLink>
      </Stack>
      {props.changes.length === 0 ? (
        <Typography
          sx={{ ...card, px: 2, py: 1.75, fontSize: 14, fontWeight: 800 }}
        >
          {m.change_section_empty()}
        </Typography>
      ) : (
        <ChangeList changes={props.changes} propertyId={props.propertyId} />
      )}
    </Stack>
  )
}
