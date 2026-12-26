// The statistics' figures in one table, shown from 1200 px (openspec:
// statistics, "The statistics figures in one table"): a column for each month
// or year and the total, a row for each category, the income, the costs and
// the net result. A phone has the buttons of the charts instead.
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { formatMoney } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import { allFigures, type FiguresColumn, type FiguresRow } from './all-figures'
import type { Figures, ViewMode } from './figures'
import { categoryName } from './IncomeCostsChart'
import { barHeading } from './labels'

/** `01/2026`: a month's number, in two digits, and year. */
const monthHeading = (key: string) => `${key.slice(5, 7)}/${key.slice(0, 4)}`

function columnHeading(column: FiguresColumn): string {
  if (column.kind === 'total') {
    return m.statistics_all_figures_total()
  }
  return column.kind === 'month'
    ? monthHeading(column.key)
    : barHeading(column.bar, 'year')
}

const rowName = (row: FiguresRow): string => {
  if (row.kind === 'category') {
    return categoryName(row.key)
  }
  switch (row.key) {
    case 'income':
      return m.statistics_income()
    case 'costs':
      return m.statistics_costs()
    case 'net':
      return m.statistics_net_title()
  }
}

/** The row names stay in view when the months scroll sideways. */
const stickyName = {
  position: 'sticky',
  left: 0,
  zIndex: 1,
  bgcolor: 'background.paper',
  whiteSpace: 'nowrap',
} as const

export function AllFiguresTable(props: { figures: Figures; mode: ViewMode }) {
  const { columns, rows } = allFigures(props.figures, props.mode)
  const title = m.statistics_all_figures_title()
  return (
    <Stack
      data-testid="all-figures"
      sx={{
        display: { xs: 'none', lg: 'flex' },
        // Under the two cards, the whole width of the page's grid.
        gridColumn: { lg: '1 / -1' },
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.tile)}px`,
        p: 2,
        gap: 1,
      }}
    >
      <Typography component="h2" sx={{ fontSize: 17, fontWeight: 900 }}>
        {title}
      </Typography>
      <Box
        tabIndex={0}
        role="region"
        aria-label={title}
        sx={{ overflowX: 'auto' }}
      >
        <Table size="small">
          <caption style={{ position: 'absolute', left: -10000 }}>
            {title}
          </caption>
          <TableHead>
            <TableRow>
              <TableCell scope="col" sx={stickyName}>
                <span style={{ position: 'absolute', left: -10000 }}>
                  {m.transactions_category()}
                </span>
              </TableCell>
              {columns.map((column) => (
                <TableCell
                  key={column.key}
                  align="right"
                  scope="col"
                  sx={{
                    whiteSpace: 'nowrap',
                    fontWeight: column.kind === 'total' ? 900 : undefined,
                  }}
                >
                  {columnHeading(column)}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.key} data-row={row.key}>
                <TableCell
                  component="th"
                  scope="row"
                  sx={{
                    ...stickyName,
                    fontWeight: row.kind === 'sum' ? 900 : undefined,
                  }}
                >
                  {rowName(row)}
                </TableCell>
                {row.cents.map((cents, i) => (
                  <TableCell
                    key={columns[i].key}
                    align="right"
                    sx={{
                      whiteSpace: 'nowrap',
                      fontWeight:
                        row.kind === 'sum' || columns[i].kind === 'total'
                          ? 900
                          : undefined,
                    }}
                  >
                    {formatMoney(cents)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Stack>
  )
}
