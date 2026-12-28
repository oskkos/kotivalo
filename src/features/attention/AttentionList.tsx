// The rows of what needs attention, the same in the card and the dialog
// (openspec: attention, "Grouping what needs attention"): each item opens the
// page where its matter is handled, and a group of one kind on several flats
// opens in place to show them.
import ButtonBase from '@mui/material/ButtonBase'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useRouter } from '@tanstack/react-router'
import { useId, useState, type MouseEvent } from 'react'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import {
  attentionPath,
  attentionRows,
  type AttentionItem,
  type AttentionRow,
} from './items'
import { attentionKindTitle, attentionText } from './labels'

interface Props {
  items: readonly AttentionItem[]
  /** Called when an item is selected, e.g. to close the dialog around the list. */
  onSelect?: () => void
}

const rowSx = {
  display: 'flex',
  width: '100%',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 1.5,
  px: 1.75,
  py: 1.25,
  minHeight: 44,
  textAlign: 'left',
  bgcolor: 'background.paper',
  border: `1px solid ${roles.line.card}`,
  borderRadius: `${String(radii.card)}px`,
} as const

function ItemLink(props: {
  item: AttentionItem
  /** The kind is said by the group above. */
  inGroup?: boolean
  onSelect?: () => void
}) {
  const router = useRouter()
  const { item } = props
  const path = attentionPath(item)
  function open(event: MouseEvent<HTMLAnchorElement>) {
    // Let the browser open a new tab or window as it would for any link.
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.button !== 0
    ) {
      return
    }
    event.preventDefault()
    props.onSelect?.()
    void router.navigate({ href: path })
  }
  return (
    <ButtonBase component="a" href={path} onClick={open} sx={rowSx}>
      <Stack sx={{ minWidth: 0 }}>
        <Typography variant="subtitle1" component="span">
          {item.streetAddress}
        </Typography>
        {props.inGroup ? null : (
          <Typography variant="body2" component="span" sx={{ fontWeight: 800 }}>
            {attentionKindTitle(item.kind)}
          </Typography>
        )}
        <Typography variant="body2" component="span" color="text.secondary">
          {attentionText(item)}
        </Typography>
      </Stack>
    </ButtonBase>
  )
}

function Chevron(props: { open: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{
        flexShrink: 0,
        transform: props.open ? 'rotate(180deg)' : undefined,
      }}
    >
      <path d="M6 9 L12 15 L18 9" />
    </svg>
  )
}

function Group(props: {
  row: Extract<AttentionRow, { type: 'group' }>
  onSelect?: () => void
}) {
  const [open, setOpen] = useState(false)
  const listId = useId()
  const { row } = props
  return (
    <Stack sx={{ gap: 0.75 }}>
      <ButtonBase
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => {
          setOpen((was) => !was)
        }}
        sx={rowSx}
      >
        <Typography variant="subtitle1" component="span">
          {m.attention_group({
            title: attentionKindTitle(row.kind),
            flats: m.properties_count({ count: row.flats }),
          })}
        </Typography>
        <Chevron open={open} />
      </ButtonBase>
      {open ? (
        <Stack
          id={listId}
          component="ul"
          aria-label={attentionKindTitle(row.kind)}
          sx={{ gap: 0.75, m: 0, p: 0, pl: 1.5, listStyle: 'none' }}
        >
          {row.items.map((item) => (
            <li key={`${item.propertyId}:${attentionPath(item)}`}>
              <ItemLink item={item} inGroup onSelect={props.onSelect} />
            </li>
          ))}
        </Stack>
      ) : null}
    </Stack>
  )
}

export function AttentionList(props: Props) {
  const rows = attentionRows(props.items)
  return (
    <Stack
      component="ul"
      aria-label={m.attention_title()}
      sx={{ gap: 0.75, m: 0, p: 0, listStyle: 'none' }}
    >
      {rows.map((row) => (
        <li
          key={
            row.type === 'group'
              ? row.kind
              : `${row.item.propertyId}:${attentionPath(row.item)}`
          }
        >
          {row.type === 'group' ? (
            <Group row={row} onSelect={props.onSelect} />
          ) : (
            <ItemLink item={row.item} onSelect={props.onSelect} />
          )}
        </li>
      ))}
    </Stack>
  )
}
