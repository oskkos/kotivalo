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
  formatMonth,
  formatMonthName,
  formatMonthRange,
  formatMoney,
  formatShare,
} from '#/lib/format'
import { tenantNames } from '#/lib/tenant-names'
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
  /** The summary's year: a payment for another year's month names it. */
  year: number
  /** The id the row's button controls. */
  id: string
  breakdown: RowBreakdown
  propertyId: string
  /** A former owner has no access to the flat's pages: no links. */
  former: boolean
}

/** A month's name, with its year when it isn't the summary's year. */
function monthText(month: string, year: number): string {
  return month.startsWith(`${String(year)}-`)
    ? formatMonthName(month)
    : formatMonth(Number(month.slice(0, 4)), Number(month.slice(5, 7)))
}

function lineText(line: BreakdownLine, year: number): string {
  switch (line.kind) {
    case 'payment':
      return [
        formatDate(line.date),
        monthText(line.month, year),
        line.tenants === null ? null : tenantNames(line.tenants),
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
        // An improvement's tenth: which of the ten the year is.
        line.tenth === undefined
          ? null
          : m.flat_tax_breakdown_tenth_of({ n: line.tenth }),
      ]
        .filter((part) => part !== null)
        .join(dot)
    case 'run':
      return [
        line.name,
        formatMonthRange(line.from, line.to),
        m.amounts_per_month({ amount: formatMoney(line.monthly) }),
        line.oneOff ? m.month_exception_title() : null,
        line.oneOff?.note ?? null,
      ]
        .filter((part) => part !== null && part !== '')
        .join(dot)
    case 'deposit_damage':
      return [
        formatDate(line.date),
        line.tenants === null ? null : tenantNames(line.tenants),
      ]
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
  year: number
  propertyId: string
  former: boolean
}) {
  const { line, propertyId, former } = props
  const text = lineText(line, props.year)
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

/**
 * The part's amount at the share: the row's own, or for damage kept the
 * compensation before the cap, which `DamageNote` then splits.
 */
const atShare = (part: PartBreakdown): number =>
  part.damage?.compensation ?? part.cents

/** What a group of lines adds up to, and the part's amount under the last. */
function Footer(props: { part: PartBreakdown; group: ShareGroup }) {
  const { part, group } = props
  const total = formatMoney(group.cents)
  // The improvements' tenths: a tenth of the total before the share.
  const tenth = group.tenth === undefined ? null : formatMoney(group.tenth)
  if (!part.shared) {
    return (
      <Typography sx={summary}>
        {tenth === null
          ? m.flat_tax_breakdown_total({ total })
          : m.flat_tax_breakdown_tenth_total({ total, tenth })}
      </Typography>
    )
  }
  const share = formatShare(group.share)
  const amount = formatMoney(atShare(part))
  const last = part.groups.length === 1
  let text: string
  if (tenth === null) {
    text = last
      ? m.flat_tax_breakdown_group_result({ total, share, amount })
      : m.flat_tax_breakdown_group({ total, share })
  } else {
    text = last
      ? m.flat_tax_breakdown_tenth_group_result({ total, tenth, share, amount })
      : m.flat_tax_breakdown_tenth_group({ total, tenth, share })
  }
  return <Typography sx={summary}>{text}</Typography>
}

/** How much of the damage kept the row counts, and what is outside it. */
function DamageNote(props: { damage: NonNullable<PartBreakdown['damage']> }) {
  const { counted, outside } = props.damage
  let text: string | null = null
  if (counted > 0 && outside > 0) {
    text = m.flat_tax_breakdown_cap({
      counted: formatMoney(counted),
      outside: formatMoney(outside),
    })
  } else if (counted > 0) {
    text = m.flat_tax_breakdown_amount({ amount: formatMoney(-counted) })
  } else if (outside > 0) {
    text = m.flat_tax_breakdown_damage_outside({
      outside: formatMoney(outside),
    })
  }
  if (text === null) {
    return null
  }
  return <Typography sx={{ ...summary, mt: 0.5 }}>{text}</Typography>
}

function Part(props: {
  part: PartBreakdown
  year: number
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
            // A share may come back later in the year: the first line tells
            // the groups apart.
            key={`${String(group.share)}|${keys[0] ?? ''}`}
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
                  year={props.year}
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
          {part.damage
            ? m.flat_tax_breakdown_shares_result({
                amount: formatMoney(part.damage.compensation),
              })
            : m.flat_tax_breakdown_amount({ amount: formatMoney(part.cents) })}
        </Typography>
      ) : null}
      {part.damage ? <DamageNote damage={part.damage} /> : null}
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
          year={props.year}
          propertyId={props.propertyId}
          former={props.former}
        />
      ))}
    </Box>
  )
}
