// A flat's charges by year (Design canvas: Vastikkeet kuukausittain,
// VastikeKuukaudetUseat; openspec: recurring-amounts, "The charges page"):
// the year's total, the maintenance charge and each financing charge by
// treatment, and the months newest first. Computed from the periods; nothing
// here is stored.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { YearChoice } from '#/components/YearChoice'
import { formatMoney, formatMonthName } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import type { FinancingTreatment, PropertyRole } from '#/server/db/schema'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import {
  chargesOfYear,
  chargeYears,
  type ChargeMonth,
  type ChargePeriods,
  type FinancingLine,
  type MonthCharge,
  type TreatmentKey,
} from './charges'
import type { RecurringAmountsView } from './recurring-amounts.server'
import { chargeLabel, kindLabel, treatmentLabel } from './labels'
import type { Period } from './periods'
import { AmountsAndMonths } from '#/components/AmountsAndMonths'
import { MonthMark } from './MonthMark'
import { MonthSumsTable } from './MonthSumsTable'
import { VacantMark } from '#/features/tenancies/VacantMark'
import { vacantMonth, type TenancyDates } from '#/features/tenancies/vacancy'

export interface ChargesPageView {
  role: PropertyRole
  /** The user may record on the flat: an owner within their plan (plus). */
  canRecord: boolean
  today: string
  amounts: ChargePeriods
  treatments: Period<FinancingTreatment>[]
  /** The dates of every tenancy of the flat, for marking vacant months. */
  tenancies: readonly TenancyDates[]
}

const periodsOf = (view: RecurringAmountsView): ChargePeriods => ({
  maintenance: view.amounts.maintenance_charge,
  financing: view.financingCharges,
  exceptions: view.exceptions,
})

export const chargesPageView = (
  view: RecurringAmountsView & { tenancies: readonly TenancyDates[] },
): ChargesPageView => ({
  role: view.role,
  canRecord: view.canRecord,
  today: view.today,
  amounts: periodsOf(view),
  treatments: view.treatments,
  tenancies: view.tenancies,
})

/** Some charge has started, so there are months to show. */
export const hasChargeMonths = (view: RecurringAmountsView): boolean =>
  chargeYears(periodsOf(view), view.today).length > 0

interface MonthsProps {
  view: ChargesPageView
  propertyId: string
  /** The year shown; the current year when not chosen or not offered. */
  year: number | undefined
  onYear: (year: number) => void
}

interface Props extends MonthsProps {
  address: string
  onBack: () => void
  /** The charge amounts beside the months from 1200 px. */
  amounts?: ReactNode
}

const card = {
  bgcolor: 'background.paper',
  border: `1px solid ${roles.line.card}`,
  borderRadius: `${String(radii.card)}px`,
} as const

const TextLink = createLink(Link)
const ButtonLink = createLink(Button)

function treatmentText(key: TreatmentKey): string {
  return key === 'not_set'
    ? m.charges_treatment_not_set()
    : treatmentLabel[key]()
}

/** The charge's name: the maintenance charge, or a financing charge's. */
const labelOf = (charge: MonthCharge) =>
  charge.kind === 'maintenance_charge'
    ? kindLabel.maintenance_charge()
    : chargeLabel(charge)

/** "Hoitovastike 214,00 € · Putkiremontti 86,00 €", charges above 0 only. */
function monthDetail(row: ChargeMonth): string {
  return row.charges
    .filter((charge) => charge.cents > 0 || charge.oneOff !== undefined)
    .map((charge) =>
      m.charges_month_charge({
        charge: labelOf(charge),
        amount: formatMoney(charge.cents),
      }),
    )
    .join(' · ')
}

/** The marks of a month: a changed amount, a started or ended charge. */
function monthMarks(row: ChargeMonth): { key: string; text: string }[] {
  return row.charges.flatMap((charge) => {
    const label = labelOf(charge)
    const marks: { key: string; text: string }[] = []
    if (charge.oneOff) {
      marks.push({
        key: `${charge.key}-one-off`,
        text: m.charges_one_off({
          charge: label,
          amount: formatMoney(charge.oneOff.usual),
        }),
      })
      if (charge.oneOff.note !== null) {
        marks.push({ key: `${charge.key}-note`, text: charge.oneOff.note })
      }
    }
    if (charge.previous !== undefined) {
      marks.push({
        key: `${charge.key}-changed`,
        text: m.charges_changed({
          charge: label,
          amount: formatMoney(charge.previous),
        }),
      })
    }
    if (charge.started) {
      marks.push({
        key: `${charge.key}-started`,
        text: m.charges_started({ charge: label }),
      })
    }
    if (charge.ended) {
      marks.push({
        key: `${charge.key}-ended`,
        text: m.charges_ended({ charge: label }),
      })
    }
    return marks
  })
}

/** A financing line: its name, and the term with its treatment as a note. */
function financingLabel(line: FinancingLine): { label: string; note: string } {
  const treatment = treatmentText(line.treatment)
  return line.name === null
    ? { label: kindLabel.financing_charge(), note: treatment }
    : { label: line.name, note: m.charges_financing_note({ treatment }) }
}

function SummaryRow(props: { label: string; note?: string; amount: number }) {
  return (
    <Stack
      direction="row"
      sx={{
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 1.5,
        minHeight: 44,
        py: 0.5,
        borderTop: `1px solid ${roles.line.divider}`,
      }}
    >
      <Typography
        component="dt"
        sx={{ fontSize: 14, fontWeight: 800, color: 'text.secondary' }}
      >
        {props.label}
        {props.note ? (
          <Box
            component="span"
            sx={{ display: 'block', fontSize: 12, fontWeight: 700 }}
          >
            {props.note}
          </Box>
        ) : null}
      </Typography>
      <Typography component="dd" sx={{ m: 0, fontSize: 15, fontWeight: 900 }}>
        {formatMoney(props.amount)}
      </Typography>
    </Stack>
  )
}

/** The table's columns: the year's charges with something to show in it. */
function tableColumns(months: readonly ChargeMonth[]) {
  const columns = new Map<string, string>()
  // Oldest first, so a charge added in the year comes last.
  for (const charge of [...months].reverse().flatMap((row) => row.charges)) {
    if (charge.cents > 0 || charge.oneOff || charge.ended) {
      columns.set(charge.key, columns.get(charge.key) ?? labelOf(charge))
    }
  }
  return [...columns].map(([key, label]) => ({ key, label }))
}

/** The year's charges: the page's content, and a column of the charge amounts page. */
export function ChargeMonths(props: MonthsProps) {
  const { view } = props
  const years = chargeYears(view.amounts, view.today)
  const currentYear = Number(view.today.slice(0, 4))
  const year =
    props.year !== undefined && years.includes(props.year)
      ? props.year
      : currentYear
  const charges = chargesOfYear(view.amounts, view.treatments, year, view.today)

  return (
    <>
      {years.length === 0 ? (
        <Stack
          component="section"
          aria-labelledby="charges-empty-title"
          sx={{ ...card, px: 2, py: 2.5, gap: 1, alignItems: 'flex-start' }}
        >
          <Typography
            id="charges-empty-title"
            component="h2"
            sx={{ fontSize: 17, fontWeight: 900 }}
          >
            {m.charges_empty_title()}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {m.charges_empty_text()}
          </Typography>
          {view.canRecord ? (
            <ButtonLink
              to="/properties/$propertyId/amounts"
              params={{ propertyId: props.propertyId }}
              variant="contained"
              sx={{ mt: 0.5, borderRadius: 999 }}
            >
              {m.charges_empty_set()}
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
              {m.charges_title()}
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
            aria-labelledby="charges-total-title"
            sx={{ ...card, px: 2, py: 1.75, gap: 0.5 }}
          >
            <Typography
              id="charges-total-title"
              component="h2"
              variant="body2"
              sx={{ fontWeight: 800, color: 'text.secondary' }}
            >
              {m.charges_year_total({ year: String(year) })}
            </Typography>
            <Typography sx={{ fontSize: 26, fontWeight: 900 }}>
              {formatMoney(charges.total)}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {m.charges_months_counted({ count: charges.months.length })}
              {charges.estimate === undefined
                ? null
                : ` · ${m.charges_estimate({ amount: formatMoney(charges.estimate) })}`}
            </Typography>
            <Box component="dl" sx={{ m: 0, mt: 1 }}>
              {charges.months.some((row) =>
                row.charges.some(
                  (charge) => charge.kind === 'maintenance_charge',
                ),
              ) ? (
                <SummaryRow
                  label={kindLabel.maintenance_charge()}
                  amount={charges.maintenance}
                />
              ) : null}
              {charges.financing.map((line) => (
                <SummaryRow
                  key={`${line.chargeId}-${line.treatment}`}
                  {...financingLabel(line)}
                  amount={line.cents}
                />
              ))}
            </Box>
          </Stack>
          {charges.months.length > 0 ? (
            <MonthSumsTable
              label={m.charges_title()}
              columns={tableColumns(charges.months)}
              rows={charges.months.map((row) => ({
                month: row.month,
                vacant: vacantMonth(view.tenancies, row.month),
                cents: Object.fromEntries(
                  // Not an ended charge's 0.
                  row.charges
                    .filter((charge) => charge.cents > 0 || charge.oneOff)
                    .map((charge) => [charge.key, charge.cents]),
                ),
                total: row.total,
                marks: monthMarks(row),
              }))}
            />
          ) : null}
          {charges.months.length > 0 ? (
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
              {charges.months.map((row, i) => (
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
                    <Typography variant="body2" color="text.secondary">
                      {monthDetail(row)}
                    </Typography>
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
          ) : null}
          <Typography variant="body2" color="text.secondary" sx={{ px: 0.5 }}>
            {m.charges_footnote()}{' '}
            <TextLink
              to="/properties/$propertyId/amounts"
              params={{ propertyId: props.propertyId }}
              // Beside the amounts there is nowhere to go.
              sx={{ fontWeight: 800, display: { lg: 'none' } }}
            >
              {m.amounts_title()}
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

export function ChargesPage(props: Props) {
  const { view } = props
  return (
    <AmountsAndMonths
      own="months"
      title={m.charges_title()}
      wideTitle={m.amounts_title()}
      line={props.address}
      backLabel={m.amounts_back()}
      onBack={props.onBack}
      amounts={props.amounts}
      months={<ChargeMonths {...props} />}
      hasMonths={chargeYears(view.amounts, view.today).length > 0}
    />
  )
}
