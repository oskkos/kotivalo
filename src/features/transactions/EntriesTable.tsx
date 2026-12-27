// A year's entries as a table, from 1200 px (openspec: transactions, "The
// entries as a table on wide screens"), with the choice of one category above
// it. A narrower window has the lists by month. An entry opens beside the
// table.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableFooter from '@mui/material/TableFooter'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import { CurrentLink } from '#/components/CurrentLink'
import { formatDate, formatMoney, formatMoneyChange } from '#/lib/format'
import { personName } from '#/lib/person-name'
import { m } from '#/paraglide/messages.js'
import type { TransactionCategory } from '#/server/db/schema'
import { roles } from '#/theme/roles'
import { TOUCH_TARGET } from '#/theme/theme'
import { radii } from '#/theme/tokens'
import { categoryCounts, netOf, shownCategory } from './entries-table'
import { categoryLabel } from './labels'
import { signedAmount } from './signed-amount'
import { ReceiptMark } from './ReceiptMark'
import type { ListedEntry } from './transactions.server'

interface Props {
  propertyId: string
  /** The year's entries, newest first. */
  entries: readonly ListedEntry[]
  /** The category in the address. */
  category?: TransactionCategory
  onCategory: (category: TransactionCategory | undefined) => void
  /** The entry open beside the table. */
  selectedId?: string
  onEntry: (id: string) => void
}

function CategoryChoice(props: {
  entries: readonly ListedEntry[]
  shown: TransactionCategory | undefined
  onCategory: Props['onCategory']
}) {
  const counts = categoryCounts(props.entries)
  if (counts.length < 2) {
    return null
  }
  const options = [
    {
      category: undefined,
      label: m.documents_all_count({ count: String(props.entries.length) }),
    },
    ...counts.map(({ category, count }) => ({
      category,
      label: m.transactions_category_count({
        category: categoryLabel[category](),
        count: String(count),
      }),
    })),
  ]
  return (
    <Stack
      role="group"
      aria-label={m.transactions_category_filter()}
      direction="row"
      sx={{ gap: 1, flexWrap: 'wrap' }}
    >
      {options.map(({ category, label }) => {
        const pressed = category === props.shown
        return (
          <Button
            key={category ?? 'all'}
            variant={pressed ? 'contained' : 'outlined'}
            aria-pressed={pressed}
            onClick={() => {
              props.onCategory(category)
            }}
            sx={{ borderRadius: 999, minHeight: TOUCH_TARGET, px: 2 }}
          >
            {label}
          </Button>
        )
      })}
    </Stack>
  )
}

export function EntriesTable(props: Props) {
  const shown = shownCategory(props.entries, props.category)
  const entries = props.entries.filter(
    (entry) => shown === undefined || entry.category === shown,
  )
  const net = netOf(entries)
  // With an entry open the table is narrow, so who logged it gives way.
  const loggedBy = {
    display: {
      lg: props.selectedId === undefined ? 'table-cell' : 'none',
      xl: 'table-cell',
    },
  }
  return (
    <Stack sx={{ display: { xs: 'none', lg: 'flex' }, gap: 1.5, minWidth: 0 }}>
      <CategoryChoice
        entries={props.entries}
        shown={shown}
        onCategory={props.onCategory}
      />
      <Box
        role="region"
        aria-label={m.transactions_table_title()}
        tabIndex={0}
        sx={{
          overflowX: 'auto',
          bgcolor: 'background.paper',
          border: `1px solid ${roles.line.card}`,
          borderRadius: `${String(radii.card)}px`,
          '& th, & td': { px: 1.5 },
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
              <TableCell scope="col">{m.transactions_date()}</TableCell>
              <TableCell scope="col">{m.transactions_category()}</TableCell>
              <TableCell scope="col">{m.transactions_note()}</TableCell>
              <TableCell scope="col" sx={loggedBy}>
                {m.transactions_logged_by()}
              </TableCell>
              <TableCell scope="col">{m.transactions_receipt()}</TableCell>
              <TableCell scope="col" align="right">
                {m.transactions_amount()}
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {entries.map((entry) => {
              const selected = entry.id === props.selectedId
              return (
                <TableRow
                  key={entry.id}
                  hover
                  // The date's link does the same; the row is for a mouse.
                  onClick={(event) => {
                    if (!(event.target as Element).closest('a')) {
                      props.onEntry(entry.id)
                    }
                  }}
                  sx={{
                    cursor: 'pointer',
                    ...(selected ? { bgcolor: 'tint.yellow' } : {}),
                  }}
                >
                  <TableCell component="th" scope="row" sx={{ py: 0 }}>
                    <CurrentLink
                      to="/properties/$propertyId/transactions/$transactionId"
                      params={{
                        propertyId: props.propertyId,
                        transactionId: entry.id,
                      }}
                      search={{ category: shown }}
                      resetScroll={false}
                      current={selected}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        minHeight: TOUCH_TARGET,
                        color: 'text.primary',
                        fontWeight: 900,
                        textDecoration: 'none',
                      }}
                    >
                      {formatDate(entry.date)}
                    </CurrentLink>
                  </TableCell>
                  <TableCell>{categoryLabel[entry.category]()}</TableCell>
                  <TableCell sx={{ overflowWrap: 'anywhere' }}>
                    {entry.note}
                  </TableCell>
                  <TableCell sx={loggedBy}>
                    {entry.loggedByYou
                      ? m.sharing_you()
                      : personName(entry.createdBy.name)}
                  </TableCell>
                  <TableCell>
                    {entry.hasReceipt ? <ReceiptMark /> : '–'}
                  </TableCell>
                  <TableCell
                    align="right"
                    sx={{ fontWeight: 900, whiteSpace: 'nowrap' }}
                  >
                    {signedAmount(entry)}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell component="th" scope="row">
                {m.transactions_table_total()}
              </TableCell>
              <TableCell />
              <TableCell />
              <TableCell sx={loggedBy} />
              <TableCell />
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                {net === 0 ? formatMoney(0) : formatMoneyChange(net)}
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </Box>
    </Stack>
  )
}
