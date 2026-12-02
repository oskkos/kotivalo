// The items one form 7H row is counted from (openspec: year-summary, "The
// breakdown of a form 7H row"), shown under the row when it is open. The
// amounts are in full for the whole flat; the part's amount under them is
// the row's own, so the two always agree.
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import { categoryLabel } from '#/features/transactions/labels'
import {
  formatDate,
  formatMonthName,
  formatMonthRange,
  formatMoney,
  formatShare,
} from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import type {
  BreakdownLine,
  PartBreakdown,
  RowBreakdown,
  ShareGroup,
} from './breakdown'
import { OriginalLabel } from './OriginalLabel'
import { partOriginal } from './row-text'
import type { RowNumber } from './summary'

const TextLink = createLink(Link)

/** The separator the app puts between facts on one line. */
const dot = ' · '

interface Props {
  row: RowNumber
  /** The id the row's button controls. */
  id: string
  breakdown: RowBreakdown
  propertyId: string
  /** A former owner has no access to the flat's pages: no links. */
  former: boolean
}

function lineText(line: BreakdownLine): string {
  switch (line.kind) {
    case 'payment':
      return [
        formatDate(line.date),
        formatMonthName(line.month),
        line.tenantName,
        line.fromDeposit ? m.rent_month_from_deposit() : null,
      ]
        .filter((part) => part !== null)
        .join(dot)
    case 'entry':
      return [
        formatDate(line.date),
        line.note !== null && line.note !== ''
          ? line.note
          : categoryLabel[line.category](),
      ].join(dot)
    case 'run':
      return [
        line.name,
        formatMonthRange(line.from, line.to),
        m.amounts_per_month({ amount: formatMoney(line.monthly) }),
      ]
        .filter((part) => part !== null && part !== '')
        .join(dot)
    case 'deposit_damage':
      return [formatDate(line.date), line.tenantName]
        .filter((part) => part !== null)
        .join(dot)
  }
}

/** Keys for the lines of a group: the same payment twice gets a counter. */
function keysOf(lines: readonly BreakdownLine[]): string[] {
  const seen = new Map<string, number>()
  return lines.map((line) => {
    const base =
      line.kind === 'entry'
        ? line.id
        : line.kind === 'run'
          ? `${line.name ?? ''}|${line.from}`
          : `${line.date}|${line.tenancyId}|${String(line.cents)}`
    const count = seen.get(base) ?? 0
    seen.set(base, count + 1)
    return `${base}|${String(count)}`
  })
}

function Line(props: {
  line: BreakdownLine
  propertyId: string
  former: boolean
}) {
  const { line, propertyId, former } = props
  const text = lineText(line)
  const label = { fontSize: 13, fontWeight: 700, lineHeight: 1.35 } as const
  let content = <Typography sx={label}>{text}</Typography>
  if (!former && line.kind === 'payment') {
    content = (
      <TextLink
        to="/properties/$propertyId/rent/$tenancyId/$month"
        params={{
          propertyId,
          tenancyId: line.tenancyId,
          month: line.month,
        }}
        underline="hover"
        sx={{ ...label, display: 'flex', alignItems: 'center', minHeight: 44 }}
      >
        {text}
      </TextLink>
    )
  } else if (!former && line.kind === 'entry') {
    content = (
      <TextLink
        to="/properties/$propertyId/transactions/$transactionId"
        params={{ propertyId, transactionId: line.id }}
        underline="hover"
        sx={{ ...label, display: 'flex', alignItems: 'center', minHeight: 44 }}
      >
        {text}
      </TextLink>
    )
  }
  return (
    <Box
      component="li"
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1.5,
        minHeight: 32,
      }}
    >
      {content}
      <Typography
        component="span"
        sx={{ fontSize: 13, fontWeight: 800, whiteSpace: 'nowrap' }}
      >
        {formatMoney(line.cents)}
      </Typography>
    </Box>
  )
}

const summary = {
  fontSize: 12,
  fontWeight: 800,
  color: 'text.secondary',
  lineHeight: 1.4,
} as const

/** What a group of lines adds up to, and the part's amount under the last. */
function Footer(props: { part: PartBreakdown; group: ShareGroup }) {
  const { part, group } = props
  const total = formatMoney(group.cents)
  if (!part.shared) {
    return (
      <Typography sx={summary}>
        {m.flat_tax_breakdown_total({ total })}
      </Typography>
    )
  }
  const share = formatShare(group.share)
  return (
    <Typography sx={summary}>
      {part.groups.length === 1
        ? m.flat_tax_breakdown_group_result({
            total,
            share,
            amount: formatMoney(part.cents),
          })
        : m.flat_tax_breakdown_group({ total, share })}
    </Typography>
  )
}

function Part(props: {
  part: PartBreakdown
  propertyId: string
  former: boolean
}) {
  const { part } = props
  return (
    <Box>
      <Typography
        component="h4"
        sx={{ fontSize: 12, fontWeight: 900, textTransform: 'none' }}
      >
        <OriginalLabel label={partOriginal(part.part)} />
      </Typography>
      {part.groups.map((group) => {
        const keys = keysOf(group.lines)
        return (
          <Box
            key={group.share}
            sx={{
              mt: 0.5,
              pb: 0.75,
              '& + &': {
                borderTop: `1px dashed ${roles.line.dashed}`,
                pt: 0.75,
              },
            }}
          >
            <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
              {group.lines.map((line, i) => (
                <Line
                  key={keys[i]}
                  line={line}
                  propertyId={props.propertyId}
                  former={props.former}
                />
              ))}
            </Box>
            <Footer part={part} group={group} />
          </Box>
        )
      })}
      {part.groups.length > 1 ? (
        <Typography sx={{ ...summary, color: 'text.primary' }}>
          {m.flat_tax_breakdown_amount({ amount: formatMoney(part.cents) })}
        </Typography>
      ) : null}
      {part.cap ? (
        <Typography sx={{ ...summary, mt: 0.5 }}>
          {m.flat_tax_breakdown_cap({
            counted: formatMoney(part.cap.counted),
            outside: formatMoney(part.cap.outside),
          })}
        </Typography>
      ) : null}
    </Box>
  )
}

export function RowBreakdownView(props: Props) {
  return (
    <Box
      id={props.id}
      role="region"
      aria-label={m.flat_tax_breakdown_label({ row: props.row })}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        bgcolor: 'tint.sand',
        borderRadius: '12px',
        px: 1.5,
        py: 1.25,
        mb: 1,
      }}
    >
      {props.breakdown.map((part) => (
        <Part
          key={part.part}
          part={part}
          propertyId={props.propertyId}
          former={props.former}
        />
      ))}
    </Box>
  )
}
