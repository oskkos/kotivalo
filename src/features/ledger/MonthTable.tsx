// The months of the income and costs page as a table, from 1200 px (openspec:
// ledger, "The income and costs page as a table on wide screens"): a row for
// each month, newest first, and the sum of them. A narrower window has the
// months' cards alone. The chosen month's card is beside the table.
import Box from '@mui/material/Box'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableFooter from '@mui/material/TableFooter'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import { CurrentLink } from '#/components/CurrentLink'
import { VacantMark } from '#/features/tenancies/VacantMark'
import { formatMoney, formatMonthName } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { TOUCH_TARGET } from '#/theme/theme'
import { radii } from '#/theme/tokens'
import type { Ledger } from './ledger'
import { monthTable, type MonthColumn } from './month-table'
import { ledgerLabels, rowName } from './row-name'

function heading(column: MonthColumn, labels: Record<string, string>): string {
  if ('row' in column) {
    return rowName(column.row, labels)
  }
  switch (column.key) {
    case 'rent':
      return m.rent_payments_title()
    case 'other_income':
      return m.ledger_table_other_income()
    case 'recorded':
      return m.ledger_table_recorded()
    case 'costs':
      return m.ledger_costs()
    case 'net':
      return m.ledger_net()
    case 'not_counted':
      return m.ledger_table_not_counted()
  }
}

const isSum = (column: MonthColumn) =>
  column.key === 'costs' || column.key === 'net'

/** The months stay in view when the columns scroll sideways. */
const sticky = { position: 'sticky', left: 0, zIndex: 1 } as const

export function MonthTable(props: {
  ledger: Ledger
  propertyId: string
  year: number
  /** `YYYY-MM` */
  chosen: string
  onMonth: (month: string) => void
}) {
  const { columns, rows, totals } = monthTable(props.ledger)
  const labels = ledgerLabels(props.ledger)
  const amount = (cents: number | null) =>
    cents === null ? '–' : formatMoney(cents)
  return (
    <Box
      role="region"
      aria-label={m.ledger_table_title()}
      tabIndex={0}
      sx={{
        display: { xs: 'none', lg: 'block' },
        gridColumn: 1,
        gridRow: '2 / span 4',
        minWidth: 0,
        overflowX: 'auto',
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.card)}px`,
        '& th, & td': { px: { lg: 1, xl: 1.5 }, whiteSpace: 'nowrap' },
        // The month's cell is the only heading of a body and a footer row.
        '& thead th:first-of-type, & tbody th, & tfoot th': {
          ...sticky,
          bgcolor: 'background.paper',
        },
        '& tbody tr:last-of-type > *': { borderBottom: 0 },
        '& tfoot th': { whiteSpace: 'normal' },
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
            {columns.map((column) => (
              <TableCell
                key={column.key}
                scope="col"
                align="right"
                // A long name wraps instead of widening its column.
                sx={{ maxWidth: 130, '&&': { whiteSpace: 'normal' } }}
              >
                {heading(column, labels)}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map(({ month, cells }) => {
            const chosen = month.month === props.chosen
            return (
              <TableRow
                key={month.month}
                hover
                // The month's link does the same; the whole row is for a mouse.
                onClick={(event) => {
                  if (!(event.target as Element).closest('a')) {
                    props.onMonth(month.month)
                  }
                }}
                sx={{
                  cursor: 'pointer',
                  ...(chosen
                    ? {
                        bgcolor: 'tint.yellow',
                        '&& > th': { bgcolor: 'tint.yellow' },
                      }
                    : {}),
                }}
              >
                <TableCell component="th" scope="row" sx={{ py: 0 }}>
                  <CurrentLink
                    to="/properties/$propertyId/ledger"
                    params={{ propertyId: props.propertyId }}
                    search={{ year: props.year, month: month.month }}
                    resetScroll={false}
                    current={chosen}
                    sx={{
                      display: 'flex',
                      // Under the name where the columns need the width.
                      flexDirection: { lg: 'column', xl: 'row' },
                      alignItems: { lg: 'flex-start', xl: 'center' },
                      justifyContent: { lg: 'center', xl: 'flex-start' },
                      columnGap: 1,
                      minHeight: TOUCH_TARGET,
                      color: 'text.primary',
                      fontWeight: 900,
                      textDecoration: 'none',
                    }}
                  >
                    {formatMonthName(month.month)}
                    {month.vacant ? <VacantMark /> : null}
                  </CurrentLink>
                </TableCell>
                {cells.map((cents, i) => (
                  <TableCell
                    key={columns[i].key}
                    align="right"
                    sx={{
                      fontWeight: isSum(columns[i]) ? 900 : undefined,
                      color:
                        columns[i].key === 'not_counted'
                          ? 'text.secondary'
                          : undefined,
                    }}
                  >
                    {amount(cents)}
                  </TableCell>
                ))}
              </TableRow>
            )
          })}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell component="th" scope="row">
              {m.ledger_table_total()}
            </TableCell>
            {totals.map((cents, i) => (
              <TableCell key={columns[i].key} align="right">
                {formatMoney(cents)}
              </TableCell>
            ))}
          </TableRow>
        </TableFooter>
      </Table>
    </Box>
  )
}
