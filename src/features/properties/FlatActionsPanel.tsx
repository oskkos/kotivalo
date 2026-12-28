// The details page's menu beside the page, from 900 px (spec: "The flat's
// actions beside its details on wide screens"): the flat's pages, then the
// actions, with archiving or restoring and deleting apart below them. Built
// from the same items as the menu (flat-actions.ts). Below 900 px CSS hides
// it, and the menu button shows instead. From 1200 px the pages are in the
// menu beside the page (FlatFrame.tsx) and the actions under it
// (`FlatActionsUnderMenu`).
import Box from '@mui/material/Box'
import Divider from '@mui/material/Divider'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import { useId } from 'react'
import { ReasonAlert } from '#/components/ReasonAlert'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { layout } from '#/theme/theme'
import type { FlatAction, FlatCommand } from './flat-actions'
import type { FlatDetails } from './details.server'
import { useFlatActions } from './use-flat-actions'

const ListItemLink = createLink(ListItemButton)

const itemSx = {
  minHeight: 44,
  px: 1.5,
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
        sx={{ px: 1.5, pt: 0.5, pb: 0.5, color: 'text.secondary' }}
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

interface PanelProps {
  actions: FlatAction[]
  /** A restore is being saved: its item can't be selected again. */
  restoring: boolean
  onAction: (action: FlatCommand) => void
}

/** The actions, with archiving or restoring and deleting apart below them. */
function ActionsGroup(props: PanelProps) {
  return (
    <Group
      title={m.flat_details_actions()}
      items={props.actions.filter((item) => item.group === 'actions')}
      after={props.actions.filter((item) => item.group === 'danger')}
      busy={props.restoring}
      onAction={props.onAction}
    />
  )
}

/**
 * Scrolls an element into view when it appears, as a ref. Only as far as
 * needed, so one already in view stays where it is. jsdom has no
 * `scrollIntoView`.
 */
function bringIntoView(element: HTMLElement | null) {
  if (element !== null && 'scrollIntoView' in element) {
    element.scrollIntoView({ block: 'nearest' })
  }
}

/**
 * The actions under the menu of the flat's pages, from 1200 px. The menu's
 * frame hides it in a narrower window.
 */
export function FlatActionsUnderMenu(props: {
  view: FlatDetails
  /** After the flat was restored: reload. */
  onChanged: () => Promise<void>
}) {
  const { actions, onAction, restoring, restoreAlert, dialogs } =
    useFlatActions(props.view, props.onChanged)
  return (
    <>
      {/* Above the actions: the menu's box scrolls on its own, and below
          them the alert would be out of sight in a low window. The flat may
          have been restored from the band since. */}
      {restoreAlert === undefined || props.view.archivedOn === null ? null : (
        <Box ref={bringIntoView}>
          <ReasonAlert reason={restoreAlert} />
        </Box>
      )}
      <ActionsGroup
        actions={actions}
        restoring={restoring}
        onAction={onAction}
      />
      {dialogs}
    </>
  )
}

export function FlatActionsPanel(props: PanelProps) {
  const inGroup = (group: FlatAction['group']) =>
    props.actions.filter((item) => item.group === group)
  return (
    <Box
      sx={{
        display: { xs: 'none', md: 'flex', lg: 'none' },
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
      <Group
        title={m.flat_details_pages()}
        items={inGroup('pages')}
        busy={props.restoring}
        onAction={props.onAction}
      />
      <ActionsGroup {...props} />
    </Box>
  )
}
