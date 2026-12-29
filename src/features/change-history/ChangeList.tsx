// A list of a flat's changes (openspec: change-history, "How a change
// reads"): what changed and its current details, then who and when; a row
// opens the page of what it changed while that exists.
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import { categoryLabel } from '#/features/transactions/labels'
import { chargeName } from '#/lib/charge-labels'
import { formatDayTime, formatMoney, formatMonth } from '#/lib/format'
import { personName } from '#/lib/person-name'
import { tenantFirstNames } from '#/lib/tenant-names'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import { isChangeKind } from './kinds'
import { changeText } from './texts'
import { changeLink, type ChangeDetails, type ChangeView } from './view'

const RowLink = createLink(Link)

/** The subject's current details as one line, or nothing. */
export function detailsText(details: ChangeDetails | null): string | null {
  if (!details) {
    return null
  }
  switch (details.type) {
    case 'entry':
      return m.change_detail_amount({
        name: categoryLabel[details.category](),
        amount: formatMoney(details.amount),
      })
    case 'payment':
      return m.change_detail_amount({
        name: formatMonth(
          Number(details.month.slice(0, 4)),
          Number(details.month.slice(5, 7)),
        ),
        amount: formatMoney(details.amount),
      })
    case 'payment_year':
      return String(details.year)
    case 'document':
      return details.name
    case 'tenancy':
      return tenantFirstNames(details.tenants)
    case 'usage_charge':
      return chargeName({
        kind: details.chargeKind,
        description: details.description,
      })
  }
}

function ChangeRow(props: {
  change: ChangeView
  propertyId: string
  first: boolean
}) {
  const { change, propertyId } = props
  if (!isChangeKind(change.kind)) {
    return null
  }
  const details = detailsText(change.details)
  const link = changeLink(change, propertyId)
  const person = change.own ? m.sharing_you() : personName(change.actorName)
  const content = (
    <Stack sx={{ minWidth: 0, flex: 1 }}>
      <Typography sx={{ fontSize: 15, fontWeight: 900 }}>
        {changeText[change.kind]()}
      </Typography>
      {details ? (
        <Typography variant="body2" sx={{ fontWeight: 800 }}>
          {details}
        </Typography>
      ) : null}
      <Typography variant="body2" color="text.secondary">
        {m.change_meta({
          person,
          time: formatDayTime(change.createdAt),
        })}
      </Typography>
    </Stack>
  )
  const sx = {
    display: 'flex',
    alignItems: 'center',
    minHeight: 64,
    px: 1.75,
    py: 1,
    color: 'text.primary',
  } as const
  return (
    <Box
      component="li"
      sx={{
        borderTop: props.first ? 'none' : `1px solid ${roles.line.divider}`,
      }}
    >
      {link ? (
        <RowLink {...link} underline="none" sx={sx}>
          {content}
        </RowLink>
      ) : (
        <Box sx={sx}>{content}</Box>
      )}
    </Box>
  )
}

export function ChangeList(props: {
  changes: readonly ChangeView[]
  propertyId: string
}) {
  return (
    <Box
      component="ul"
      sx={{
        m: 0,
        p: 0,
        listStyle: 'none',
        overflow: 'hidden',
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.card)}px`,
      }}
    >
      {props.changes.map((change, i) => (
        <ChangeRow
          key={change.id}
          change={change}
          propertyId={props.propertyId}
          first={i === 0}
        />
      ))}
    </Box>
  )
}
