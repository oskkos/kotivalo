// A flat's usage charges page, *Käyttömaksut* (Design canvas: Käyttömaksut;
// openspec: usage-charges, "The usage charges page"): the charges not ended
// with their amount today, the per-occupant detail, the start and the next
// change, the ended ones apart, or that there are none. Owners get the add
// and change links from the route.
import { recordingNote } from '#/features/plus/recording-note'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'
import { monthText } from '#/features/recurring-amounts/labels'
import { isEnded, periodOn } from '#/features/recurring-amounts/periods'
import { chargeName } from '#/lib/charge-labels'
import { formatDate, formatMoney } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { lastCharged } from './ended-like'
import {
  occupantsOn,
  usageChargesOfMonth,
  usageChargeYears,
  type UsageChargePeriods,
} from './months'
import type { UsageChargesView } from './usage-charges.server'
import { AmountsAndMonths } from '#/components/AmountsAndMonths'
import type { UsageChargeLinks } from './UsageChargeLinks'

/** The usage charges and, for owners, the links that change them. */
interface UsageChargesProps extends Partial<UsageChargeLinks> {
  view: Pick<
    UsageChargesView,
    'role' | 'recording' | 'canRecord' | 'today' | 'charges' | 'tenancies'
  >
}

interface Props extends UsageChargesProps {
  address: string
  onBack: () => void
  /** Owners only: the link to add a usage charge, at the bottom below 1200 px. */
  add?: ReactNode
  /** The same at the top of the page from 1200 px. */
  wideAdd?: ReactNode
  /** The year's months beside the usage charges from 1200 px. */
  months?: ReactNode
}

const card = {
  bgcolor: 'background.paper',
  border: `1px solid ${roles.line.card}`,
  borderRadius: `${String(radii.card)}px`,
} as const

/** "22,00 €/asukas/kk · 2 asukasta", or the amount per month. */
export function perUnitText(
  charge: Pick<UsageChargePeriods, 'basis'>,
  amount: number,
  persons: number,
): string {
  return charge.basis === 'per_occupant'
    ? m.usage_charge_per_occupant_detail({
        amount: formatMoney(amount),
        occupants: m.occupants_count({ persons }),
      })
    : m.amounts_per_month({ amount: formatMoney(amount) })
}

/** An upcoming amount: per occupant per month, or per month. */
export function unitAmount(
  charge: Pick<UsageChargePeriods, 'basis'>,
  amount: number,
): string {
  return charge.basis === 'per_occupant'
    ? m.usage_charge_per_occupant_amount({ amount: formatMoney(amount) })
    : m.amounts_per_month({ amount: formatMoney(amount) })
}

/**
 * The flat's one-off usage charge months, newest first, each with the one-off
 * amount, the usual amount and the note (openspec: usage-charges, "The usage
 * charges page"). Owners add and open one.
 */
function OneOffMonths(props: {
  view: Props['view']
  owner: boolean
  addOneOff: Props['addOneOff']
  editOneOff: Props['editOneOff']
}) {
  const { view } = props
  const rows = view.charges
    .flatMap((charge) =>
      charge.exceptions.map((e) => ({
        charge,
        ...e,
        usual: usageChargesOfMonth([charge], view.tenancies, e.month)
          ?.charges[0]?.oneOff?.usual,
      })),
    )
    .sort(
      (a, b) =>
        b.month.localeCompare(a.month) ||
        a.charge.id.localeCompare(b.charge.id),
    )
  const canAdd = view.charges.some((c) => c.periods.length > 0)
  return (
    <Stack
      component="section"
      aria-labelledby="usage-charge-one-offs"
      sx={{ ...card, pt: 1.75, pb: 1.5, pl: 2, pr: 1.75 }}
    >
      <Typography
        id="usage-charge-one-offs"
        variant="body2"
        component="h2"
        sx={{ fontWeight: 800, color: 'text.secondary' }}
      >
        {m.month_exception_cards_title()}
      </Typography>
      {rows.length === 0 ? (
        <Typography
          sx={{ fontSize: 15, fontWeight: 900, color: 'text.secondary', py: 1 }}
        >
          {m.month_exception_none()}
        </Typography>
      ) : (
        <Box
          component="ul"
          aria-labelledby="usage-charge-one-offs"
          sx={{ listStyle: 'none', m: 0, p: 0 }}
        >
          {rows.map((row) => {
            const content = (
              <Stack
                sx={{ flex: 1, minWidth: 0, gap: 0.25, textAlign: 'left' }}
              >
                <Typography sx={{ fontSize: 15, fontWeight: 900 }}>
                  {m.month_exception_row({
                    charge: chargeName(row.charge),
                    month: monthText(row.month),
                  })}
                </Typography>
                <Typography sx={{ fontSize: 18, fontWeight: 900 }}>
                  {formatMoney(row.amount)}
                </Typography>
                {row.usual === undefined ? null : (
                  <Typography variant="body2" color="text.secondary">
                    {m.month_exception_usually({
                      amount: formatMoney(row.usual),
                    })}
                  </Typography>
                )}
                {row.note === null ? null : (
                  <Typography variant="body2" color="text.secondary">
                    {row.note}
                  </Typography>
                )}
              </Stack>
            )
            return (
              <Box
                component="li"
                key={row.id}
                sx={{
                  '& + &': { borderTop: `1px solid ${roles.line.divider}` },
                }}
              >
                {props.owner && props.editOneOff ? (
                  props.editOneOff(
                    { chargeId: row.charge.id, month: row.month },
                    content,
                  )
                ) : (
                  <Box sx={{ display: 'flex', py: 1.25 }}>{content}</Box>
                )}
              </Box>
            )
          })}
        </Box>
      )}
      {props.owner && canAdd ? props.addOneOff : null}
    </Stack>
  )
}

/** The usage charges: the page's content, and a column of the months page. */
export function UsageCharges(props: UsageChargesProps) {
  const { view } = props
  // An owner of a read-only flat sees the charges but changes nothing.
  const owner = view.canRecord
  // This month's occupants: those on its first day, as the charges count.
  const persons = occupantsOn(view.tenancies, `${view.today.slice(0, 7)}-01`)
  const active = view.charges.filter((c) => !isEnded(c.periods, view.today))
  const ended = view.charges.filter((c) => isEnded(c.periods, view.today))
  return (
    <>
      {view.charges.length === 0 ? (
        <Typography sx={{ ...card, px: 2, py: 1.75, fontWeight: 800 }}>
          {m.usage_charges_none()}
        </Typography>
      ) : null}
      {active.length > 0 ? (
        <Box
          component="ul"
          aria-label={m.usage_charges_title()}
          sx={{ ...card, listStyle: 'none', m: 0, px: 2, py: 0 }}
        >
          {active.map((charge) => {
            const current = periodOn(charge.periods, view.today)
            const shown = current ?? charge.periods.at(0)
            const upcoming = charge.periods.find(
              (p) => p.validFrom > view.today && p !== shown,
            )
            const per = charge.basis === 'per_occupant' ? persons : 1
            return (
              <Box
                component="li"
                key={charge.id}
                sx={{
                  py: 1.25,
                  '& + &': { borderTop: `1px solid ${roles.line.divider}` },
                }}
              >
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(0, 1fr) auto',
                    alignItems: 'center',
                    columnGap: 1.5,
                  }}
                >
                  <Stack sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 900 }}>
                      {chargeName(charge)}
                    </Typography>
                    {shown && charge.basis === 'per_occupant' ? (
                      <Typography variant="body2" color="text.secondary">
                        {perUnitText(charge, shown.value, persons)}
                      </Typography>
                    ) : null}
                    {shown ? (
                      <Typography variant="body2" color="text.secondary">
                        {m.amounts_from({
                          date: formatDate(shown.validFrom),
                        })}
                      </Typography>
                    ) : null}
                  </Stack>
                  {shown ? (
                    <Typography sx={{ fontWeight: 900, gridColumn: 1 }}>
                      {m.amounts_per_month({
                        amount: formatMoney(shown.value * per),
                      })}
                    </Typography>
                  ) : null}
                  {owner && props.change ? (
                    // Beside the texts and the amount under them.
                    <Box sx={{ gridColumn: 2, gridRow: '1 / span 2' }}>
                      {props.change(charge)}
                    </Box>
                  ) : null}
                </Box>
                {upcoming ? (
                  <Box
                    sx={{
                      mt: 0.75,
                      bgcolor: roles.tint.yellow,
                      borderRadius: `${String(radii.input)}px`,
                      px: 1.5,
                      py: 0.75,
                      fontSize: 13,
                      fontWeight: 800,
                    }}
                  >
                    {m.amounts_upcoming({
                      date: formatDate(upcoming.validFrom),
                      amount: unitAmount(charge, upcoming.value),
                    })}
                  </Box>
                ) : null}
              </Box>
            )
          })}
        </Box>
      ) : null}
      {ended.length > 0 ? (
        <Stack
          component="section"
          aria-labelledby="ended-usage-charges"
          sx={{ gap: 0.75 }}
        >
          <Typography
            id="ended-usage-charges"
            component="h2"
            sx={{ fontSize: 15, fontWeight: 900 }}
          >
            {m.usage_charges_ended_title()}
          </Typography>
          <Box
            component="ul"
            sx={{ ...card, listStyle: 'none', m: 0, px: 2, py: 0 }}
          >
            {ended.map((charge) => {
              const last = lastCharged(charge.periods)
              return (
                <Stack
                  component="li"
                  key={charge.id}
                  direction="row"
                  sx={{ alignItems: 'center', gap: 1.5, minHeight: 56 }}
                >
                  <Stack sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 800 }}>
                      {chargeName(charge)}
                    </Typography>
                    {last?.validTo ? (
                      <Typography variant="body2" color="text.secondary">
                        {m.amounts_charge_ended({
                          date: formatDate(last.validTo),
                          amount: unitAmount(charge, last.value),
                        })}
                      </Typography>
                    ) : null}
                  </Stack>
                  {owner ? props.change?.(charge) : null}
                </Stack>
              )
            })}
          </Box>
        </Stack>
      ) : null}
      {view.charges.length > 0 ? (
        <OneOffMonths
          view={view}
          owner={owner}
          addOneOff={props.addOneOff}
          editOneOff={props.editOneOff}
        />
      ) : null}
      <Typography variant="body2" color="text.secondary">
        {m.usage_charges_occupants_note()}
      </Typography>
      {recordingNote(view) ? (
        <Typography variant="body2" color="text.secondary">
          {recordingNote(view)}
        </Typography>
      ) : null}
    </>
  )
}

export function UsageChargesPage(props: Props) {
  const { view } = props
  const owner = view.canRecord
  return (
    <AmountsAndMonths
      own="amounts"
      title={m.usage_charges_title()}
      wideTitle={m.usage_charges_title()}
      line={props.address}
      backLabel={m.amounts_back()}
      onBack={props.onBack}
      amounts={<UsageCharges {...props} />}
      months={props.months}
      hasMonths={usageChargeYears(view.charges, view.today).length > 0}
      wideAction={owner ? props.wideAdd : undefined}
      footer={
        owner ? (
          <Box
            component="footer"
            sx={{
              display: { lg: 'none' },
              position: 'sticky',
              bottom: 0,
              px: 2.5,
              pt: 1.5,
              pb: 3.5,
              bgcolor: 'background.default',
              borderTop: `1px solid ${roles.line.card}`,
            }}
          >
            {props.add}
          </Box>
        ) : null
      }
    />
  )
}
