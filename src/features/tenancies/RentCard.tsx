// A tenancy's rent on the Tenancy page (Design canvas: Vuokrasuhde · vuokra
// ja muutokset; openspec: tenancies, "The tenancy page"): the rent in
// effect today, or the first rent of a tenancy that starts later, the next
// change and the changes newest first. Owners get the change link and the
// undo from the route.
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'
import { monthText } from '#/features/recurring-amounts/labels'
import {
  monthOf,
  periodOn,
  type MonthException,
  type Period,
} from '#/features/recurring-amounts/periods'
import { UndoButton } from '#/features/recurring-amounts/UndoDialog'
import { formatDate, formatMoney } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { usualRent } from './month'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { shownDay, startsAfterEnd } from './status'
import type { Tenancy } from './tenancy.repository.server'

interface Props {
  tenancy: Pick<Tenancy, 'validFrom' | 'validTo'>
  /** Oldest first. */
  rents: readonly Period<number>[]
  /** The tenancy's one-off months, oldest first. */
  rentExceptions: readonly MonthException[]
  today: string
  /** Owners only: the link to change the rent. */
  change?: ReactNode
  /** Owners only: the link to add a one-off month. */
  exceptionAdd?: ReactNode
  /** Owners only: wraps a one-off month's row in the link that opens its form. */
  exceptionLink?: (exception: MonthException, row: ReactNode) => ReactNode
  /** Owners only: undoing the latest change, offered with two periods. */
  onUndo?: () => void
}

export function RentCard(props: Props) {
  const { rents } = props
  // A tenancy that starts later shows its first rent,
  // and an ended tenancy its last.
  const day = shownDay(props.tenancy, props.today)
  const over = props.today > day
  const current = periodOn(rents, day)
  const upcoming = rents.find(
    (p) => p.validFrom > day && !startsAfterEnd(props.tenancy, p.validFrom),
  )
  const thisMonth = props.rentExceptions.find((e) => e.month === monthOf(day))
  const oneOffs = [...props.rentExceptions].reverse()
  return (
    <Stack
      component="section"
      aria-labelledby="rent-title"
      sx={{
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.card)}px`,
        overflow: 'hidden',
      }}
    >
      <Stack
        direction="row"
        sx={{ alignItems: 'center', gap: 1.5, px: 2, pt: 1.75, pb: 1.25 }}
      >
        <Stack sx={{ flex: 1, minWidth: 0, gap: 0.25 }}>
          <Typography
            id="rent-title"
            component="h2"
            variant="body2"
            sx={{ fontWeight: 800, color: 'text.secondary' }}
          >
            {m.tenancy_rent()}
          </Typography>
          <Typography sx={{ fontSize: 24, fontWeight: 900 }}>
            {current
              ? m.tenancy_rent_value({ amount: formatMoney(current.value) })
              : m.tenancy_rent_not_set()}
          </Typography>
          {current ? (
            <Typography variant="body2" color="text.secondary">
              {m.amounts_from({ date: formatDate(current.validFrom) })}
            </Typography>
          ) : null}
        </Stack>
        {props.change}
      </Stack>
      {thisMonth ? (
        <Box
          sx={{
            mx: 2,
            mb: 1.25,
            bgcolor: roles.tint.lavender,
            borderRadius: `${String(radii.input)}px`,
            px: 1.5,
            py: 1,
            fontSize: 13,
            fontWeight: 800,
          }}
        >
          {over
            ? m.tenancy_rent_last_month({
                amount: formatMoney(thisMonth.amount),
              })
            : m.tenancy_rent_this_month({
                amount: formatMoney(thisMonth.amount),
              })}
          {thisMonth.note === null ? null : (
            <Typography
              component="span"
              variant="body2"
              sx={{ display: 'block', fontWeight: 700 }}
            >
              {thisMonth.note}
            </Typography>
          )}
        </Box>
      ) : null}
      {upcoming ? (
        <Box
          sx={{
            mx: 2,
            mb: 1.25,
            bgcolor: roles.tint.yellow,
            borderRadius: `${String(radii.input)}px`,
            px: 1.5,
            py: 1,
            fontSize: 13,
            fontWeight: 800,
          }}
        >
          {m.amounts_upcoming({
            date: formatDate(upcoming.validFrom),
            amount: m.amounts_per_month({
              amount: formatMoney(upcoming.value),
            }),
          })}
        </Box>
      ) : null}
      {rents.length > 1 ? (
        <Box
          sx={{
            borderTop: `1px solid ${roles.line.card}`,
            bgcolor: 'background.default',
            px: 2,
            pb: props.onUndo ? 0.5 : 0,
          }}
        >
          <Box
            component="ul"
            aria-label={m.tenancy_rent_changes()}
            sx={{ listStyle: 'none', m: 0, p: 0 }}
          >
            {[...rents].reverse().map((p) => (
              <Box
                component="li"
                key={p.validFrom}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  minHeight: 44,
                  '& + &': { borderTop: `1px solid ${roles.line.divider}` },
                }}
              >
                <Typography component="span" sx={{ fontWeight: 800 }}>
                  {m.amounts_from({ date: formatDate(p.validFrom) })}
                </Typography>
                <Typography component="span" sx={{ fontWeight: 900 }}>
                  {formatMoney(p.value)}
                </Typography>
              </Box>
            ))}
          </Box>
          {props.onUndo ? <UndoButton onClick={props.onUndo} /> : null}
        </Box>
      ) : null}
      {oneOffs.length > 0 || props.exceptionAdd ? (
        <Box
          sx={{
            borderTop: `1px solid ${roles.line.card}`,
            px: 2,
            py: 1,
          }}
        >
          <Typography
            component="h3"
            variant="body2"
            sx={{ fontWeight: 800, color: 'text.secondary', pt: 0.5 }}
          >
            {m.month_exception_cards_title()}
          </Typography>
          {oneOffs.length > 0 ? (
            <Box
              component="ul"
              aria-label={m.month_exception_cards_title()}
              sx={{ listStyle: 'none', m: 0, p: 0 }}
            >
              {oneOffs.map((e) => {
                const usual = usualRent(props.tenancy, rents, e.month)
                const row = (
                  <Stack sx={{ minHeight: 52, py: 0.75, gap: 0.25 }}>
                    <Stack
                      direction="row"
                      sx={{ justifyContent: 'space-between', gap: 1 }}
                    >
                      <Typography component="span" sx={{ fontWeight: 800 }}>
                        {monthText(e.month)}
                      </Typography>
                      <Typography component="span" sx={{ fontWeight: 900 }}>
                        {formatMoney(e.amount)}
                      </Typography>
                    </Stack>
                    {usual === undefined ? null : (
                      <Typography variant="body2" color="text.secondary">
                        {m.month_exception_usually({
                          amount: formatMoney(usual),
                        })}
                      </Typography>
                    )}
                    {e.note === null ? null : (
                      <Typography variant="body2" color="text.secondary">
                        {e.note}
                      </Typography>
                    )}
                  </Stack>
                )
                return (
                  <Box
                    component="li"
                    key={e.id}
                    sx={{
                      '& + &': { borderTop: `1px solid ${roles.line.divider}` },
                    }}
                  >
                    {props.exceptionLink ? props.exceptionLink(e, row) : row}
                  </Box>
                )
              })}
            </Box>
          ) : null}
          {props.exceptionAdd}
        </Box>
      ) : null}
    </Stack>
  )
}
