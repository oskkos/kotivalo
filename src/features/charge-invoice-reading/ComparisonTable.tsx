// The invoice's charges against the flat's, from 1200 px (openspec:
// charge-invoice-reading, "The invoice's charges compared on wide screens").
// A phone has the card's sentences instead.
import Box from '@mui/material/Box'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableFooter from '@mui/material/TableFooter'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { formatDate, formatMoney, formatMoneyChange } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import type { ComparedLine, Comparison } from './comparison'
import { chargeLabel, lineLabel } from './describe'
import type { ChargeLabels } from './labels'
import type { StoredReading } from './stored-reading'

const NONE = '–'

const money = (cents: number | null) =>
  cents === null ? NONE : formatMoney(cents)

/** The difference, when there is something to compare. */
function Difference(props: { now: number | null; invoice: number | null }) {
  if (props.now === null || props.invoice === null) {
    return NONE
  }
  const difference = props.invoice - props.now
  if (difference === 0) {
    return m.charge_invoice_table_same()
  }
  return (
    <Box
      component="span"
      sx={{
        bgcolor: roles.tint.yellow,
        color: roles.text.primary,
        borderRadius: 999,
        display: 'inline-block',
        whiteSpace: 'nowrap',
        px: 1,
        py: 0.5,
        fontWeight: 900,
      }}
    >
      {formatMoneyChange(difference)}
    </Box>
  )
}

export function ComparisonTable(props: {
  comparison: Comparison
  reading: StoredReading
  labels: ChargeLabels
}) {
  const { comparison, labels } = props
  const { lines } = props.reading.periods[comparison.period]
  const name = ({ charge, line }: ComparedLine) =>
    charge ? chargeLabel(charge, labels) : lineLabel(lines[line])
  return (
    <Box sx={{ display: { xs: 'none', lg: 'block' } }}>
      <Typography
        variant="body2"
        component="h3"
        id={`charge-comparison-${String(comparison.period)}`}
        sx={{ fontWeight: 800, color: 'text.secondary', mb: 0.75 }}
      >
        {m.charge_invoice_table_title({ date: formatDate(comparison.month) })}
      </Typography>
      <Box
        sx={{
          border: `1px solid ${roles.line.card}`,
          borderRadius: `${String(radii.tile)}px`,
          overflowX: 'auto',
        }}
      >
        <Table
          size="small"
          aria-labelledby={`charge-comparison-${String(comparison.period)}`}
          sx={{
            '& th, & td': {
              px: 1,
              py: 1,
              fontSize: 13,
              fontWeight: 700,
              color: 'text.primary',
              borderColor: roles.line.divider,
              fontVariantNumeric: 'tabular-nums',
            },
            // The amounts have non-breaking spaces; the words may wrap.
            '& td, & thead th:not(:first-of-type)': { textAlign: 'right' },
            // A long name breaks, so that the amounts are never cut off.
            '& th[scope="row"]': {
              hyphens: 'auto',
              overflowWrap: 'anywhere',
            },
            '& tbody th, & tfoot th, & tfoot td': { fontWeight: 900 },
            '& thead th': { color: 'text.secondary', fontWeight: 800 },
            '& tfoot tr > *': { borderBottom: 0 },
          }}
        >
          <TableHead>
            <TableRow>
              <TableCell>{m.charge_invoice_table_charge()}</TableCell>
              <TableCell>{m.charge_invoice_table_now()}</TableCell>
              <TableCell>{m.charge_invoice_table_invoice()}</TableCell>
              <TableCell>{m.charge_invoice_table_difference()}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {comparison.lines.map((row) => (
              <TableRow key={row.line}>
                <TableCell component="th" scope="row">
                  {name(row)}
                </TableCell>
                <TableCell>{money(row.now)}</TableCell>
                <TableCell>{money(row.invoice)}</TableCell>
                <TableCell>
                  <Difference now={row.now} invoice={row.invoice} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          {comparison.total ? (
            <TableFooter>
              <TableRow>
                <TableCell component="th" scope="row">
                  {m.charge_invoice_table_total()}
                </TableCell>
                <TableCell>{money(comparison.total.now)}</TableCell>
                <TableCell>{money(comparison.total.invoice)}</TableCell>
                <TableCell>
                  {comparison.total.invoice === comparison.total.now
                    ? m.charge_invoice_table_same()
                    : formatMoneyChange(
                        comparison.total.invoice - comparison.total.now,
                      )}
                </TableCell>
              </TableRow>
            </TableFooter>
          ) : null}
        </Table>
      </Box>
    </Box>
  )
}
