// The details page's menu as a panel beside the page, from 900 px (spec:
// "The flat's actions beside its details on wide screens"): the flat's pages,
// then the actions, with archiving or restoring and deleting apart below
// them. Built from the same items as the menu (flat-actions.ts). Below 900 px
// CSS hides it, and the menu button shows instead.
import Box from '@mui/material/Box'
import Divider from '@mui/material/Divider'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import { useId } from 'react'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { layout } from '#/theme/theme'
import type { FlatAction, FlatCommand } from './flat-actions'

const ListItemLink = createLink(ListItemButton)

const itemSx = {
  minHeight: 44,
  borderRadius: '12px',
  fontSize: 15,
  fontWeight: 800,
} as const

function Item(props: {
  item: FlatAction
  busy: boolean
  onAction: (action: FlatCommand) => void
}) {
  const { item } = props
  if (item.kind === 'link') {
    return (
      <li>
        <ListItemLink to={item.to} params={item.params} sx={itemSx}>
          {item.label}
        </ListItemLink>
      </li>
    )
  }
  return (
    <li>
      <ListItemButton
        disabled={props.busy && item.action === 'restore'}
        sx={[itemSx, item.action === 'delete' ? { color: 'error.main' } : {}]}
        onClick={() => {
          props.onAction(item.action)
        }}
      >
        {item.label}
      </ListItemButton>
    </li>
  )
}

function Group(props: {
  title: string
  items: FlatAction[]
  after?: FlatAction[]
  busy: boolean
  onAction: (action: FlatCommand) => void
}) {
  const titleId = useId()
  return (
    <Box
      component="section"
      aria-labelledby={titleId}
      sx={{
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.card)}px`,
        p: 1,
      }}
    >
      <Typography
        id={titleId}
        variant="subtitle2"
        component="h2"
        sx={{ px: 1, pt: 0.5, pb: 0.5, color: 'text.secondary' }}
      >
        {props.title}
      </Typography>
      <List disablePadding>
        {props.items.map((item) => (
          <Item
            key={item.id}
            item={item}
            busy={props.busy}
            onAction={props.onAction}
          />
        ))}
      </List>
      {props.after && props.after.length > 0 ? (
        <>
          <Divider sx={{ my: 0.75 }} />
          <List disablePadding>
            {props.after.map((item) => (
              <Item
                key={item.id}
                item={item}
                busy={props.busy}
                onAction={props.onAction}
              />
            ))}
          </List>
        </>
      ) : null}
    </Box>
  )
}

export function FlatActionsPanel(props: {
  actions: FlatAction[]
  /** A restore is being saved: its item can't be selected again. */
  restoring: boolean
  onAction: (action: FlatCommand) => void
}) {
  const inGroup = (group: FlatAction['group']) =>
    props.actions.filter((item) => item.group === group)
  return (
    <Box
      sx={{
        display: { xs: 'none', md: 'flex' },
        flexDirection: 'column',
        gap: 1.75,
        flex: '1 1 260px',
        // Moved below the page, it lines up with the page's column.
        maxWidth: layout.column.page,
        px: 2.5,
        pt: 2,
        pb: 3,
      }}
    >
      {/* From `lg` the flat's pages are in the menu beside the page. */}
      <Box sx={{ display: { lg: 'none' } }}>
        <Group
          title={m.flat_details_pages()}
          items={inGroup('pages')}
          busy={props.restoring}
          onAction={props.onAction}
        />
      </Box>
      <Group
        title={m.flat_details_actions()}
        items={inGroup('actions')}
        after={inGroup('danger')}
        busy={props.restoring}
        onAction={props.onAction}
      />
    </Box>
  )
}
