// A flat's usage charges month by month, *Käyttömaksut kuukausittain*
// (Design canvas: Käyttömaksut kuukausittain; openspec: usage-charges, "The
// usage charges by month page"): one year at a time, the year's total and
// each charge's sum, and the months newest first with each charge, the
// per-occupant detail and the previous amount of a changed one, or that the
// year has no usage charges.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { YearChoice } from '#/components/YearChoice'
import { chargeName } from '#/lib/charge-labels'
import { formatMoney, formatMonthName } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import type { PropertyRole } from '#/server/db/schema'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import {
  usageChargeYears,
  usageChargesOfYear,
  type MonthUsageCharge,
  type OccupiedTenancy,
  type UsageChargeMonth,
  type UsageChargePeriods,
} from './months'
import { AmountsAndMonths } from '#/components/AmountsAndMonths'
import { MonthMark } from '#/features/recurring-amounts/MonthMark'
import { MonthSumsTable } from '#/features/recurring-amounts/MonthSumsTable'
import { VacantMark } from '#/features/tenancies/VacantMark'
import { vacantMonth } from '#/features/tenancies/vacancy'

const TextLink = createLink(Link)
const ButtonLink = createLink(Button)

interface MonthsProps {
  view: {
    role: PropertyRole
    canRecord: boolean
    today: string
    charges: readonly UsageChargePeriods[]
    tenancies: readonly OccupiedTenancy[]
  }
  propertyId: string
  /** The year asked for; the current year otherwise. */
  year?: number
  onYear: (year: number) => void
}

interface Props extends MonthsProps {
  address: string
  onBack: () => void
  /** The usage charges beside the months from 1200 px. */
  charges?: ReactNode
  /** Owners only: the link to add a usage charge, at the top from 1200 px. */
  wideAdd?: ReactNode
}

const card = {
  bgcolor: 'background.paper',
  border: `1px solid ${roles.line.card}`,
  borderRadius: `${String(radii.card)}px`,
} as const

/** "Vesimaksu 2 × 22,00 €", or the charge's name and amount. */
function chargeLine(charge: MonthUsageCharge): string {
  // A one-off month shows its own amount: the occupants don't make it up.
  return charge.persons === null || charge.oneOff
    ? `${chargeName(charge)}\u00a0${formatMoney(charge.cents)}`
    : `${chargeName(charge)}\u00a0${m.rent_month_breakdown_per_occupant({
        persons: String(charge.persons),
        amount: formatMoney(charge.perUnit),
      })}`
}

/** The marks of a month: a one-off month and its note, a changed amount, an end. */
function monthMarks(row: UsageChargeMonth): { key: string; text: string }[] {
  const oneOffs = row.charges.flatMap((charge) =>
    charge.oneOff
      ? [
          {
            key: `${charge.id}-one-off`,
            text: m.charges_one_off({
              charge: chargeName(charge),
              amount: formatMoney(charge.oneOff.usual),
            }),
          },
          ...(charge.oneOff.note === null
            ? []
            : [{ key: `${charge.id}-note`, text: charge.oneOff.note }]),
        ]
      : [],
  )
  const changes = row.charges.flatMap((charge) =>
    charge.previous === undefined
      ? []
      : [
          {
            key: `${charge.id}-changed`,
            text: m.charges_changed({
              charge: chargeName(charge),
              amount: formatMoney(charge.previous),
            }),
          },
        ],
  )
  const ended = row.charges.flatMap((charge) =>
    charge.ended
      ? [
          {
            key: `${charge.id}-ended`,
            text: m.charges_ended({ charge: chargeName(charge) }),
          },
        ]
      : [],
  )
  return [...oneOffs, ...changes, ...ended]
}

/** Something to show in the month: an amount, or a one-off one, also of 0. */
const hasAmount = (charge: MonthUsageCharge) =>
  charge.cents > 0 || charge.oneOff !== undefined

/** The month's occupants, when it has a per-occupant charge. */
const occupantsOf = (row: UsageChargeMonth) =>
  row.charges.find((c) => c.persons !== null && hasAmount(c))?.persons ?? null

/** The table's columns: the year's charges with something to show in it. */
function tableColumns(
  charges: readonly UsageChargePeriods[],
  months: readonly UsageChargeMonth[],
) {
  const shown = new Set(
    months.flatMap((row) =>
      row.charges
        .filter(
          (c) => c.cents > 0 || c.oneOff !== undefined || c.ended === true,
        )
        .map((c) => c.id),
    ),
  )
  return charges
    .filter((charge) => shown.has(charge.id))
    .map((charge) => ({ key: charge.id, label: chargeName(charge) }))
}

/** The year's months: the page's content, and a column of the usage charges page. */
export function UsageChargeMonths(props: MonthsProps) {
  const { view } = props
  const years = usageChargeYears(view.charges, view.today)
  const currentYear = Number(view.today.slice(0, 4))
  const year =
    props.year !== undefined && years.includes(props.year)
      ? props.year
      : currentYear
  const data = usageChargesOfYear(
    view.charges,
    view.tenancies,
    year,
    view.today,
  )
  return (
    <>
      {years.length === 0 ? (
        <Stack
          component="section"
          aria-labelledby="usage-months-empty"
          sx={{ ...card, px: 2, py: 2.5, gap: 1, alignItems: 'flex-start' }}
        >
          <Typography
            id="usage-months-empty"
            component="h2"
            sx={{ fontSize: 17, fontWeight: 900 }}
          >
            {m.usage_charges_none()}
          </Typography>
          {view.canRecord ? (
            <ButtonLink
              to="/properties/$propertyId/usage-charges"
              params={{ propertyId: props.propertyId }}
              variant="contained"
              sx={{ mt: 0.5, borderRadius: 999 }}
            >
              {m.usage_charges_months_empty_set()}
            </ButtonLink>
          ) : null}
        </Stack>
      ) : (
        <>
          <Stack
            direction="row"
            sx={{
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 1.5,
            }}
          >
            <Typography
              component="h2"
              sx={{
                display: { xs: 'none', lg: 'block' },
                fontSize: 18,
                fontWeight: 900,
              }}
            >
              {m.usage_charges_months_title()}
            </Typography>
            <YearChoice
              label={m.charges_year()}
              years={years}
              year={year}
              onYear={props.onYear}
            />
          </Stack>
          <Stack
            component="section"
            aria-labelledby="usage-total-title"
            sx={{ ...card, px: 2, py: 1.75, gap: 0.5 }}
          >
            <Typography
              id="usage-total-title"
              component="h2"
              variant="body2"
              sx={{ fontWeight: 800, color: 'text.secondary' }}
            >
              {m.usage_charges_months_year_total({ year: String(year) })}
            </Typography>
            <Typography sx={{ fontSize: 26, fontWeight: 900 }}>
              {formatMoney(data.total)}
            </Typography>
            {year === currentYear ? (
              <Typography variant="body2" color="text.secondary">
                {m.charges_months_counted({ count: data.months.length })}
              </Typography>
            ) : null}
            <Box component="dl" sx={{ m: 0, mt: 1 }}>
              {data.sums.map((sum) => (
                <Stack
                  key={sum.id}
                  direction="row"
                  sx={{ justifyContent: 'space-between', minHeight: 32 }}
                >
                  <Typography component="dt" sx={{ fontWeight: 800 }}>
                    {chargeName(sum)}
                  </Typography>
                  <Typography component="dd" sx={{ m: 0, fontWeight: 900 }}>
                    {formatMoney(sum.cents)}
                  </Typography>
                </Stack>
              ))}
            </Box>
          </Stack>
          {data.months.length > 0 ? (
            <MonthSumsTable
              label={m.usage_charges_months_title()}
              columns={tableColumns(view.charges, data.months)}
              showOccupants={data.months.some(
                (row) => occupantsOf(row) !== null,
              )}
              rows={data.months.map((row) => ({
                month: row.month,
                vacant: vacantMonth(view.tenancies, row.month),
                occupants: occupantsOf(row),
                cents: Object.fromEntries(
                  row.charges
                    .filter(hasAmount)
                    .map((charge) => [charge.id, charge.cents]),
                ),
                total: row.total,
                marks: monthMarks(row),
              }))}
            />
          ) : null}
          {data.months.length > 0 ? (
            <Box
              component="ul"
              aria-label={m.charges_months()}
              sx={{
                ...card,
                m: 0,
                p: 0,
                listStyle: 'none',
                overflow: 'hidden',
                display: { lg: 'none' },
              }}
            >
              {data.months.map((row, i) => (
                <Stack
                  key={row.month}
                  component="li"
                  direction="row"
                  sx={{
                    alignItems: 'center',
                    gap: 1.5,
                    minHeight: 60,
                    px: 2,
                    py: 1,
                    borderTop:
                      i === 0 ? 'none' : `1px solid ${roles.line.divider}`,
                  }}
                >
                  <Stack
                    sx={{ flex: 1, minWidth: 0, alignItems: 'flex-start' }}
                  >
                    <Stack
                      direction="row"
                      sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}
                    >
                      <Typography sx={{ fontSize: 15, fontWeight: 900 }}>
                        {formatMonthName(row.month)}
                      </Typography>
                      {vacantMonth(view.tenancies, row.month) ? (
                        <VacantMark />
                      ) : null}
                    </Stack>
                    {row.total > 0 || row.charges.some((c) => c.oneOff) ? (
                      <Typography variant="body2" color="text.secondary">
                        {row.charges
                          .filter(
                            (charge) =>
                              charge.cents > 0 || charge.oneOff !== undefined,
                          )
                          .map(chargeLine)
                          .join(' · ')}
                      </Typography>
                    ) : null}
                    {monthMarks(row).map((mark) => (
                      <MonthMark key={mark.key} text={mark.text} />
                    ))}
                  </Stack>
                  <Typography
                    sx={{
                      fontSize: 16,
                      fontWeight: 900,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {formatMoney(row.total)}
                  </Typography>
                </Stack>
              ))}
            </Box>
          ) : (
            <Typography sx={{ ...card, px: 2, py: 1.75, fontWeight: 800 }}>
              {m.usage_charges_months_year_none({ year: String(year) })}
            </Typography>
          )}
          <Typography variant="body2" color="text.secondary" sx={{ px: 0.5 }}>
            {m.usage_charges_months_footnote()}{' '}
            <TextLink
              to="/properties/$propertyId/usage-charges"
              params={{ propertyId: props.propertyId }}
              // Beside the usage charges there is nowhere to go.
              sx={{ fontWeight: 800, display: { lg: 'none' } }}
            >
              {m.usage_charges_title()}
            </TextLink>
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ px: 0.5 }}>
            {m.vacant_month_footnote()}
          </Typography>
        </>
      )}
    </>
  )
}

export function UsageChargesByMonthPage(props: Props) {
  const { view } = props
  return (
    <AmountsAndMonths
      own="months"
      title={m.usage_charges_months_title()}
      wideTitle={m.usage_charges_title()}
      line={props.address}
      backLabel={m.amounts_back()}
      onBack={props.onBack}
      amounts={props.charges}
      months={<UsageChargeMonths {...props} />}
      hasMonths={usageChargeYears(view.charges, view.today).length > 0}
      wideAction={view.canRecord ? props.wideAdd : undefined}
    />
  )
}
