// The income and the costs of each month or year as two stacked bars side by
// side (openspec: statistics, "Income and costs by category"): plain SVG like
// the other charts. Colour is never the only cue: the segments are always in
// the same order, the legend under the chart is in that order too, and the
// table has the amounts.
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useRef } from 'react'
import { formatMoney } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import {
  BREAKDOWN,
  INDEX,
  segmentsOf,
  sideTotal,
  type Amounts,
  type BreakdownKey,
  type Side,
} from './breakdown'
import { useChartSize } from './chart-width'
import { BarLabel, CHART, EuroAxis, yOn, ZeroLine } from './EuroAxis'
import type { Bar } from './figures'
import { euroScale } from './scale'

/** Between the income and the costs of one month or year. */
const PAIR_GAP = 2
/** The card's colour between two segments of a bar. */
const SEGMENT_GAP = 1.5

const SIDES = ['income', 'costs'] as const satisfies readonly Side[]

/** Each category has its colour whatever the others shown. */
const COLOURS: Record<BreakdownKey, string> = {
  // The same colour as the net result's bars and the rent's line.
  rent_payments: roles.primary.main,
  other_income: roles.chart.otherIncome,
  maintenance_charge: roles.chart.maintenanceCharge,
  financing_charges: roles.chart.financingCharges,
  usage_charges: roles.chart.usageCharges,
  annual_repairs: roles.chart.annualRepairs,
  improvements: roles.chart.improvements,
  other_costs: roles.chart.otherCosts,
}

export function categoryName(key: BreakdownKey): string {
  switch (key) {
    case 'rent_payments':
      return m.rent_payments_title()
    case 'other_income':
      return m.statistics_breakdown_other_income()
    case 'maintenance_charge':
      return m.amounts_maintenance_charge()
    case 'financing_charges':
      return m.amounts_financing_charges()
    case 'usage_charges':
      return m.usage_charges_title()
    case 'annual_repairs':
      return m.statistics_breakdown_annual_repairs()
    case 'improvements':
      return m.flat_tax_outside_improvements()
    case 'other_costs':
      return m.statistics_breakdown_other_costs()
  }
}

const sideName = (side: Side): string =>
  side === 'income' ? m.statistics_income() : m.statistics_costs()

/** The categories with an amount in any of the bars, in their fixed order. */
export const categoriesIn = (bars: readonly Bar[]): BreakdownKey[] =>
  BREAKDOWN.filter((_, i) => bars.some((bar) => bar.amounts[i] !== 0)).map(
    ({ key }) => key,
  )

/** A segment's outline; the topmost one has its upper corners rounded. */
function segmentPath(
  x: number,
  top: number,
  width: number,
  bottom: number,
  rounded: boolean,
): string {
  const r = rounded ? Math.min(3, bottom - top, width / 2) : 0
  return [
    `M${String(x)} ${String(bottom)}`,
    `V${String(top + r)}`,
    `q0 ${String(-r)} ${String(r)} ${String(-r)}`,
    `H${String(x + width - r)}`,
    `q${String(r)} 0 ${String(r)} ${String(r)}`,
    `V${String(bottom)}`,
    'Z',
  ].join(' ')
}

function StackedBar(props: {
  bar: Bar
  side: Side
  x: number
  width: number
  y: (cents: number) => number
}) {
  const { bar, side, x, width, y } = props
  const segments = segmentsOf(bar.amounts, side)
  return (
    <g data-testid={`${side}-bar`}>
      {segments.map(({ key, from, to }, i) => {
        const bottom = y(from)
        const top = y(to)
        const last = i === segments.length - 1
        // A segment too low for the gap is drawn without it.
        const gap = !last && bottom - top > 2 * SEGMENT_GAP ? SEGMENT_GAP : 0
        return (
          <path
            key={key}
            data-category={key}
            d={segmentPath(x, top + gap, width, bottom, last)}
            style={{ fill: COLOURS[key] }}
          />
        )
      })}
    </g>
  )
}

export function IncomeCostsChart({
  bars,
  label,
}: {
  bars: Bar[]
  label: string
}) {
  const ref = useRef<SVGSVGElement>(null)
  const size = useChartSize(ref, CHART)
  const scale = euroScale(bars.flatMap((bar) => [bar.income, bar.costs]))
  const y = yOn(scale, size)
  const slot = (size.width - CHART.left - CHART.right) / bars.length
  const barWidth = Math.min((slot * 0.8 - PAIR_GAP) / 2, 24)
  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${String(size.width)} ${String(size.height)}`}
      role="img"
      aria-label={label}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      <EuroAxis scale={scale} size={size} />
      {bars.map((bar, i) => {
        const middle = CHART.left + (i + 0.5) * slot
        return (
          <g key={bar.key}>
            <StackedBar
              bar={bar}
              side="income"
              x={middle - PAIR_GAP / 2 - barWidth}
              width={barWidth}
              y={y}
            />
            <StackedBar
              bar={bar}
              side="costs"
              x={middle + PAIR_GAP / 2}
              width={barWidth}
              y={y}
            />
            <BarLabel bar={bar} x={middle} height={size.height} />
          </g>
        )
      })}
      <ZeroLine y={y(0)} width={size.width} />
    </svg>
  )
}

/** The categories shown with their sums for the period, and each side's total. */
export function IncomeCostsLegend({
  categories,
  amounts,
}: {
  categories: readonly BreakdownKey[]
  amounts: Amounts
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
        columnGap: 4,
        rowGap: 1.5,
      }}
    >
      {SIDES.map((side) => (
        <div key={side} data-testid={`${side}-sums`}>
          <Stack
            direction="row"
            sx={{ justifyContent: 'space-between', gap: 1, fontWeight: 900 }}
          >
            <Typography component="h3" sx={{ fontSize: 15, fontWeight: 900 }}>
              {sideName(side)}
            </Typography>
            <Typography
              component="span"
              sx={{ fontSize: 15, fontWeight: 900, whiteSpace: 'nowrap' }}
            >
              {formatMoney(sideTotal(amounts, side))}
            </Typography>
          </Stack>
          <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
            {categories
              .filter((key) => BREAKDOWN[INDEX[key]].side === side)
              .map((key) => (
                <Stack
                  key={key}
                  component="li"
                  direction="row"
                  sx={{ alignItems: 'center', gap: 1, py: 0.25 }}
                >
                  <Box
                    aria-hidden="true"
                    sx={{
                      width: 12,
                      height: 12,
                      flexShrink: 0,
                      borderRadius: '3px',
                      bgcolor: COLOURS[key],
                    }}
                  />
                  <Typography variant="body2" sx={{ flex: 1 }}>
                    {categoryName(key)}
                  </Typography>
                  <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>
                    {formatMoney(amounts[INDEX[key]])}
                  </Typography>
                </Stack>
              ))}
          </Box>
        </div>
      ))}
    </Box>
  )
}
