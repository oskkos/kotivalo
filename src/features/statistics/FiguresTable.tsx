// A chart's figures as a table behind a button, closed at first (openspec:
// statistics, "The figures of a chart as a table"): the exact amounts, for
// screen readers and for the bars that are too narrow to read.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { useId, useState } from 'react'
import { m } from '#/paraglide/messages.js'

/** A cell's text, with a note under it when there is something to say of it. */
export type TableCellData = string | { text: string; note: string }

export interface TableRowData {
  key: string
  /** The row's heading, then one text for each column. */
  heading: string
  cells: TableCellData[]
}

export function FiguresTable({
  caption,
  headings,
  rows,
  hideFrom,
}: {
  /** From this width the button and its table are not shown, because one
   * table of all the figures is ("The statistics figures in one table"). */
  hideFrom?: 'lg'

  caption: string
  /** The first column's heading, then the others'. */
  headings: string[]
  rows: TableRowData[]
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <Box sx={hideFrom === undefined ? undefined : { display: { lg: 'none' } }}>
      <Button
        variant="text"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setOpen(!open)
        }}
      >
        {open ? m.statistics_table_hide() : m.statistics_table_show()}
      </Button>
      <div id={id} hidden={!open}>
        {open && (
          <TableContainer tabIndex={0} role="region" aria-label={caption}>
            <Table size="small">
              <caption style={{ position: 'absolute', left: -10000 }}>
                {caption}
              </caption>
              <TableHead>
                <TableRow>
                  {headings.map((heading, i) => (
                    <TableCell key={heading} align={i === 0 ? 'left' : 'right'}>
                      {heading}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.key}>
                    <TableCell component="th" scope="row">
                      {row.heading}
                    </TableCell>
                    {row.cells.map((cell, i) => (
                      <TableCell key={headings[i + 1]} align="right">
                        {typeof cell === 'string' ? (
                          cell
                        ) : (
                          <>
                            {cell.text}
                            <Typography
                              variant="caption"
                              sx={{ display: 'block', color: 'text.secondary' }}
                            >
                              {cell.note}
                            </Typography>
                          </>
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </div>
    </Box>
  )
}
