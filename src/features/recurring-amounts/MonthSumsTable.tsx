// A year's charges by month as a table, from 1200 px (openspec:
// recurring-amounts, "The charges and their months on one page on wide
// screens"; usage-charges, "The usage charges and their months on one page on
// wide screens"): a column for each charge, the month's total and the sums. A
// narrower window has the months as a list.
import Box from '@mui/material/Box'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableFooter from '@mui/material/TableFooter'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import { Fragment } from 'react'
import { VacantMark } from '#/features/tenancies/VacantMark'
import { formatMoney, formatMonthName } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import { MonthMark } from './MonthMark'

export interface MonthSumsRow {
  /** `YYYY-MM` */
  month: string
  vacant: boolean
  /** The occupants counted, on a page with the column. */
  occupants?: number | null
  /** Cents by the column's key; a charge with nothing in the month is left out. */
  cents: Partial<Record<string, number>>
  total: number
  /** What changed in the month, under it. */
  marks: readonly { key: string; text: string }[]
}

export function MonthSumsTable(props: {
  /** Names the table for screen readers. */
  label: string
  columns: readonly { key: string; label: string }[]
  /** Newest first. */
  rows: readonly MonthSumsRow[]
  showOccupants?: boolean
}) {
  const { columns, rows } = props
  const sum = (key: string) =>
    rows.reduce((total, row) => total + (row.cents[key] ?? 0), 0)
  const width = columns.length + (props.showOccupants ? 3 : 2)
  return (
    <Box
      role="region"
      aria-label={props.label}
      tabIndex={0}
      sx={{
        display: { xs: 'none', lg: 'block' },
        overflowX: 'auto',
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.card)}px`,
        '& th, & td': { px: { lg: 1, xl: 1.5 }, whiteSpace: 'nowrap' },
        // The months stay in view when the columns scroll sideways.
        '& th:first-of-type': {
          position: 'sticky',
          left: 0,
          zIndex: 1,
          bgcolor: 'background.paper',
        },
        '& tbody tr:last-of-type > *': { borderBottom: 0 },
        '& tfoot td, & tfoot th': {
          borderTop: `1px solid ${roles.line.card}`,
          borderBottom: 0,
          color: 'text.primary',
          fontSize: 14,
          fontWeight: 900,
        },
      }}
    >
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell scope="col">{m.ledger_table_month()}</TableCell>
            {props.showOccupants ? (
              <TableCell
                scope="col"
                align="right"
                sx={{ '&&': { whiteSpace: 'normal' } }}
              >
                {m.charges_table_occupants()}
              </TableCell>
            ) : null}
            {columns.map((column) => (
              <TableCell
                key={column.key}
                scope="col"
                align="right"
                // A long name wraps instead of widening its column.
                sx={{
                  maxWidth: 140,
                  '&&': { whiteSpace: 'normal' },
                  overflowWrap: 'break-word',
                }}
              >
                {column.label}
              </TableCell>
            ))}
            <TableCell scope="col" align="right">
              {m.transactions_table_total()}
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => {
            // The marks are a part of the month: no line between them.
            const marked = row.marks.length > 0
            return (
              <Fragment key={row.month}>
                <TableRow
                  // `&&` wins over the cell's own class.
                  sx={marked ? { '&& > *': { borderBottom: 0 } } : undefined}
                >
                  <TableCell component="th" scope="row" sx={{ height: 44 }}>
                    <Box
                      sx={{
                        display: 'flex',
                        // Under the name where the columns need the width.
                        flexDirection: { lg: 'column', xl: 'row' },
                        alignItems: { lg: 'flex-start', xl: 'center' },
                        columnGap: 1,
                      }}
                    >
                      <Box component="span" sx={{ fontWeight: 900 }}>
                        {formatMonthName(row.month)}
                      </Box>
                      {row.vacant ? <VacantMark /> : null}
                    </Box>
                  </TableCell>
                  {props.showOccupants ? (
                    <TableCell align="right">{row.occupants ?? '–'}</TableCell>
                  ) : null}
                  {columns.map(({ key }) => {
                    const cents = row.cents[key]
                    return (
                      <TableCell key={key} align="right">
                        {cents === undefined ? '–' : formatMoney(cents)}
                      </TableCell>
                    )
                  })}
                  <TableCell align="right" sx={{ fontWeight: 900 }}>
                    {formatMoney(row.total)}
                  </TableCell>
                </TableRow>
                {marked ? (
                  <TableRow>
                    <TableCell colSpan={width} sx={{ pt: 0 }}>
                      <Box
                        sx={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: 0.5,
                          whiteSpace: 'normal',
                        }}
                      >
                        {row.marks.map((mark) => (
                          <MonthMark key={mark.key} text={mark.text} />
                        ))}
                      </Box>
                    </TableCell>
                  </TableRow>
                ) : null}
              </Fragment>
            )
          })}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell component="th" scope="row">
              {m.ledger_table_total()}
            </TableCell>
            {props.showOccupants ? <TableCell /> : null}
            {columns.map(({ key }) => (
              <TableCell key={key} align="right">
                {formatMoney(sum(key))}
              </TableCell>
            ))}
            <TableCell align="right">
              {formatMoney(rows.reduce((total, row) => total + row.total, 0))}
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </Box>
  )
}
