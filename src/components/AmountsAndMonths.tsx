// The page of a flat's charges or usage charges (openspec: recurring-amounts,
// "The charges and their months on one page on wide screens"; usage-charges,
// "The usage charges and their months on one page on wide screens"). From
// 1200 px both of its addresses show the amounts and the months side by side;
// below it each address shows its own column. CSS hides the other one, so the
// server renders one page for every width.
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import type { ReactNode } from 'react'
import { FlatPageHeader } from '#/components/FlatPageHeader'
import { Page } from '#/components/Page'
import { layout } from '#/theme/theme'

export function AmountsAndMonths(props: {
  /** The column the address is of: the only one below 1200 px. */
  own: 'amounts' | 'months'
  title: string
  /** The title of both addresses from 1200 px. */
  wideTitle: string
  line: string
  backLabel: string
  onBack: () => void
  amounts: ReactNode
  months: ReactNode
  /** There are months to show; without them the amounts are alone from 1200 px. */
  hasMonths: boolean
  /** At the top from 1200 px, and in a bar at the bottom below it. */
  wideAction?: ReactNode
  footer?: ReactNode
}) {
  const column = (which: 'amounts' | 'months') =>
    ({
      display: {
        xs: props.own === which ? 'flex' : 'none',
        lg: which === 'amounts' || props.hasMonths ? 'flex' : 'none',
      },
      minWidth: 0,
    }) as const
  return (
    <Page width="wide">
      <FlatPageHeader
        title={props.title}
        wideTitle={props.wideTitle}
        line={props.line}
        backLabel={props.backLabel}
        onBack={props.onBack}
        wideActions={props.wideAction}
      />
      <Box
        component="main"
        sx={{
          flex: 1,
          display: { xs: 'block', lg: 'grid' },
          gridTemplateColumns: props.hasMonths
            ? {
                lg: 'minmax(0, 340px) minmax(0, 1fr)',
                xl: 'minmax(0, 440px) minmax(0, 1fr)',
              }
            : { lg: `minmax(0, ${String(layout.column.page)}px)` },
          alignItems: 'start',
          columnGap: 2.5,
          px: 2.5,
          pt: 1.25,
          pb: 3,
        }}
      >
        <Stack sx={{ ...column('amounts'), gap: 1.5 }}>{props.amounts}</Stack>
        <Stack sx={{ ...column('months'), gap: 1.5 }}>{props.months}</Stack>
      </Box>
      {props.footer}
    </Page>
  )
}
