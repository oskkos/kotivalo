// A year's rent payments as a table, from 1200 px (openspec: rent-payments,
// "The rent payments as a table on wide screens"). A narrower window has the
// list. A month's payments open beside the table.
import Box from '@mui/material/Box'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableFooter from '@mui/material/TableFooter'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { CurrentLink } from '#/components/CurrentLink'
import type { TenancyWithPeriods } from '#/features/properties/property-data.server'
import { formatDate, formatMoney, formatMonthName } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { TOUCH_TARGET } from '#/theme/theme'
import { radii } from '#/theme/tokens'
import { shortStatus } from './labels'
import type { RentPayment } from './rent-payment.repository.server'
import type { RentMonth } from './status'
import { StatusChip } from './StatusChip'

export interface ChosenMonth {
  tenancyId: string
  /** `YYYY-MM` */
  month: string
}

interface Props {
  propertyId: string
  year: number
  /** The year's months, newest first; two of one month with two tenancies. */
  rows: readonly RentMonth<TenancyWithPeriods>[]
  payments: readonly RentPayment[]
  /** Name the tenant: the year has several. */
  showTenant: boolean
  /** The tenancies' names by id (`tenantLabels`). */
  labels: Record<string, string>
  /** The month open beside the table. */
  selected?: ChosenMonth
  onMonth: (chosen: ChosenMonth) => void
}

/** The date of the month's latest payment. */
export function lastPaidOn(
  payments: readonly RentPayment[],
  { tenancyId, month }: ChosenMonth,
): string | undefined {
  return payments
    .filter((p) => p.tenancyId === tenancyId && p.month === month)
    .map((p) => p.paidOn)
    .sort()
    .at(-1)
}

export function RentTable(props: Props) {
  const total = props.rows.reduce((sum, row) => sum + row.paid, 0)
  return (
    <Box
      role="region"
      aria-label={m.rent_payments_table_title()}
      tabIndex={0}
      sx={{
        display: { xs: 'none', lg: 'block' },
        overflowX: 'auto',
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.card)}px`,
        '& th, & td': { px: { lg: 1, xl: 1.5 } },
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
            <TableCell scope="col">{m.rent_payments_due_date()}</TableCell>
            <TableCell scope="col">{m.rent_payments_table_paid_on()}</TableCell>
            <TableCell scope="col">{m.rent_payments_status()}</TableCell>
            <TableCell scope="col" align="right">
              {m.rent_payments_table_paid()}
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {props.rows.map((row) => {
            const chosen = { tenancyId: row.tenancy.id, month: row.month }
            const current =
              props.selected?.month === chosen.month &&
              props.selected.tenancyId === chosen.tenancyId
            const paidOn = lastPaidOn(props.payments, chosen)
            return (
              <TableRow
                key={`${row.month}-${row.tenancy.id}`}
                hover
                // The month's link does the same; the row is for a mouse.
                onClick={(event) => {
                  if (!(event.target as Element).closest('a')) {
                    props.onMonth(chosen)
                  }
                }}
                sx={{
                  cursor: 'pointer',
                  ...(current ? { bgcolor: 'tint.yellow' } : {}),
                }}
              >
                <TableCell component="th" scope="row" sx={{ py: 0 }}>
                  <CurrentLink
                    to="/properties/$propertyId/rent/$tenancyId/$month"
                    params={{ propertyId: props.propertyId, ...chosen }}
                    search={{ year: props.year }}
                    resetScroll={false}
                    current={current}
                    sx={{
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'center',
                      minHeight: TOUCH_TARGET,
                      color: 'text.primary',
                      fontWeight: 900,
                      textDecoration: 'none',
                    }}
                  >
                    <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
                      {formatMonthName(row.month)}
                    </Box>
                    {props.showTenant ? (
                      <Typography
                        component="span"
                        variant="body2"
                        color="text.secondary"
                        sx={{ overflowWrap: 'anywhere' }}
                      >
                        {props.labels[row.tenancy.id]}
                      </Typography>
                    ) : null}
                  </CurrentLink>
                </TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>
                  {formatDate(row.dueDate)}
                </TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>
                  {paidOn === undefined ? '–' : formatDate(paidOn)}
                </TableCell>
                <TableCell>
                  <StatusChip status={row.status} text={shortStatus(row)} />
                </TableCell>
                <TableCell
                  align="right"
                  sx={{ fontWeight: 900, whiteSpace: 'nowrap' }}
                >
                  {formatMoney(row.paid)}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell component="th" scope="row" colSpan={4}>
              {m.ledger_table_total()}
            </TableCell>
            <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
              {formatMoney(total)}
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </Box>
  )
}
