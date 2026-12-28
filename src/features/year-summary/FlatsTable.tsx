// The year's flats as a table with form 7H's rows, from 1200 px (Design
// canvas: "1920 · Verot"; openspec: year-summary, "The year summary as a
// table on wide screens"). A narrower window has a card per flat.
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableFooter from '@mui/material/TableFooter'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { formatMoney } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { TOUCH_TARGET } from '#/theme/theme'
import { radii } from '#/theme/tokens'
import { rowLabel } from './row-text'
import { ROW_NUMBERS } from './summary'
import type { FlatCard } from './view'

const FlatLink = createLink(Link)

/** Row 2.1 minus rows 2.2–2.5: not a form 7H value. */
const resultOf = (flat: FlatCard) => flat.income - flat.costs

/**
 * Soft hyphens in the rows' Finnish compounds: Chromium has no Finnish
 * hyphenation, and a whole compound would set its column's width.
 */
const breakable = (text: string) =>
  text.replace(/(?<=\p{L})(vuokratulot|vastikkeet|korjauskulut)/gu, '\u00ad$1')

/** A column's heading: a short name over what it is. */
function Heading(props: { name: string; note: string }) {
  return (
    <TableCell scope="col" align="right" sx={{ verticalAlign: 'bottom' }}>
      <Box component="span" sx={{ display: 'block', fontWeight: 900 }}>
        {props.name}
      </Box>{' '}
      <Box
        component="span"
        sx={{
          display: 'block',
          fontSize: 12,
          lineHeight: 1.25,
          color: 'text.secondary',
          // The browser's own hyphenation, for Swedish and English.
          hyphens: 'auto',
          overflowWrap: 'break-word',
        }}
      >
        {breakable(props.note)}
      </Box>
    </TableCell>
  )
}

export function FlatsTable(props: {
  /** In address order. */
  flats: readonly FlatCard[]
  search: { year: number; person: string | undefined }
  onFlat: (propertyId: string) => void
  /** Under the address: the housing company and the share, and the checks. */
  lines: (flat: FlatCard) => readonly string[]
  checks: (flat: FlatCard) => ReactNode
}) {
  const { flats } = props
  const sum = (of: (flat: FlatCard) => number) =>
    formatMoney(flats.reduce((total, flat) => total + of(flat), 0))
  return (
    <Box
      role="region"
      aria-label={m.year_summary_table_title()}
      tabIndex={0}
      sx={{
        overflowX: 'auto',
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.card)}px`,
        '& th, & td': { px: { lg: 1, xl: 1.5 } },
        '& td': { whiteSpace: 'nowrap', verticalAlign: 'top', pt: 1.75 },
        '& tbody tr:last-of-type > *': { borderBottom: 0 },
        '& tfoot td, & tfoot th': {
          borderTop: `1px solid ${roles.line.card}`,
          borderBottom: 0,
          color: 'text.primary',
          fontSize: 14,
          fontWeight: 900,
          pt: 0.75,
        },
      }}
    >
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell scope="col" sx={{ verticalAlign: 'bottom' }}>
              {m.transactions_flat()}
            </TableCell>
            {ROW_NUMBERS.map((number) => (
              <Heading key={number} name={number} note={rowLabel[number]()} />
            ))}
            <Heading
              name={m.year_summary_estimate_net()}
              note={m.flat_tax_net_note()}
            />
          </TableRow>
        </TableHead>
        <TableBody>
          {flats.map((flat) => (
            <TableRow
              key={flat.propertyId}
              hover
              // The flat's link does the same; the row is for a mouse.
              onClick={(event) => {
                if (!(event.target as Element).closest('a')) {
                  props.onFlat(flat.propertyId)
                }
              }}
              sx={{ cursor: 'pointer' }}
            >
              <TableCell
                component="th"
                scope="row"
                sx={{ py: 0, pb: 1.25, minWidth: 160 }}
              >
                <FlatLink
                  to="/year-summary/$propertyId"
                  params={{ propertyId: flat.propertyId }}
                  search={props.search}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    minHeight: TOUCH_TARGET,
                    color: 'text.primary',
                    fontSize: 15,
                    fontWeight: 900,
                    textDecoration: 'none',
                  }}
                >
                  {flat.streetAddress}
                </FlatLink>
                {props.lines(flat).map((line) => (
                  <Typography
                    key={line}
                    component="span"
                    sx={{
                      display: 'block',
                      fontSize: 12,
                      fontWeight: 700,
                      color: 'text.secondary',
                    }}
                  >
                    {line}
                  </Typography>
                ))}
                {props.checks(flat)}
              </TableCell>
              {ROW_NUMBERS.map((number) => (
                <TableCell key={number} align="right">
                  {formatMoney(flat.rows[number])}
                </TableCell>
              ))}
              <TableCell align="right" sx={{ fontWeight: 900 }}>
                {formatMoney(resultOf(flat))}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell component="th" scope="row">
              {m.transactions_table_total()}
            </TableCell>
            {ROW_NUMBERS.map((number) => (
              <TableCell key={number} align="right">
                {sum((flat) => flat.rows[number])}
              </TableCell>
            ))}
            <TableCell align="right">{sum(resultOf)}</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </Box>
  )
}
