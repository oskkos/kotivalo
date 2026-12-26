// The rent and the charges of a flat as two stepped lines (openspec:
// statistics, "The rent and charges of a flat over time"): the rent solid,
// the charges dashed, named in a legend, so colour is never the only
// difference. A month without an amount is a gap in the line.
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useRef } from 'react'
import { formatEuros } from '#/lib/format'
import { roles } from '#/theme/roles'
import { useChartSize } from './chart-width'
import { euroScale } from './scale'
import { timeAxis } from './time-axis'
import type { Trend } from './trend'

/** The chart's size on a phone; a wider box draws it wider (`useChartSize`). */
const PHONE = { width: 360, height: 180 }
const LEFT = 56
// Room for the name of a year that starts in the last month of ten years.
const RIGHT = 22
const TOP = 8
const BOTTOM = 24

const index = (month: string) =>
  Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1

type Key = 'rent' | 'charges'

/**
 * The path of one line: a flat run for each step up to the next one, the last
 * up to `end`, joined together and broken at a gap.
 */
function pathOf(
  trend: Trend,
  key: Key,
  x: (month: string) => number,
  y: (cents: number) => number,
  end: number,
): string {
  const parts: string[] = []
  let previous = undefined as number | undefined
  trend.steps.forEach((step, i) => {
    const value = step[key]
    const toX = i + 1 < trend.steps.length ? x(trend.steps[i + 1].month) : end
    if (value === undefined) {
      previous = undefined
      return
    }
    const fromX = x(step.month)
    parts.push(
      previous === undefined
        ? `M${String(fromX)} ${String(y(value))}`
        : `V${String(y(value))}`,
    )
    parts.push(`H${String(toX)}`)
    previous = value
  })
  return parts.join(' ')
}

export function RentChargesChart({
  trend,
  label,
  names,
}: {
  trend: Trend
  label: string
  names: { rent: string; charges: string }
}) {
  const ref = useRef<SVGSVGElement>(null)
  const { width, height } = useChartSize(ref, PHONE)
  const values = trend.steps.flatMap((step) =>
    [step.rent, step.charges].filter((v): v is number => v !== undefined),
  )
  const scale = euroScale(values)
  const plotWidth = width - LEFT - RIGHT
  const plotHeight = height - TOP - BOTTOM
  const first = index(trend.from)
  // Each month has a width of its own, so an amount that starts in the last
  // month is a line too, not a point.
  const months = index(trend.to) - first + 1
  const x = (month: string) =>
    LEFT + ((index(month) - first) / months) * plotWidth
  const y = (cents: number) =>
    TOP + ((scale.max - cents) / (scale.max - scale.min)) * plotHeight
  return (
    <Stack sx={{ gap: 1 }}>
      <svg
        ref={ref}
        viewBox={`0 0 ${String(width)} ${String(height)}`}
        role="img"
        aria-label={label}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        {scale.ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={LEFT}
              x2={width - RIGHT}
              y1={y(tick)}
              y2={y(tick)}
              style={{
                stroke: tick === 0 ? roles.text.secondary : roles.line.divider,
              }}
              strokeWidth={tick === 0 ? 1.5 : 1}
            />
            <text
              x={LEFT - 6}
              y={y(tick)}
              textAnchor="end"
              dominantBaseline="middle"
              fontSize={10}
              style={{ fill: roles.text.secondary }}
            >
              {formatEuros(tick)}
            </text>
          </g>
        ))}
        {timeAxis(trend.from, trend.to, plotWidth).map((label) => (
          <g key={label.text} data-testid={`axis-${label.kind}`}>
            {label.kind === 'year' && (
              <line
                x1={LEFT + label.x}
                x2={LEFT + label.x}
                y1={height - BOTTOM}
                y2={height - BOTTOM + 4}
                style={{ stroke: roles.text.secondary }}
              />
            )}
            <text
              x={LEFT + label.x}
              y={height - 8}
              textAnchor={label.anchor}
              fontSize={10}
              style={{ fill: roles.text.secondary }}
            >
              {label.text}
            </text>
          </g>
        ))}
        <path
          data-testid="rent-line"
          d={pathOf(trend, 'charges', x, y, width - RIGHT)}
          fill="none"
          strokeWidth={2}
          strokeDasharray="6 4"
          style={{ stroke: roles.text.secondary }}
        />
        <path
          data-testid="rent-line"
          d={pathOf(trend, 'rent', x, y, width - RIGHT)}
          fill="none"
          strokeWidth={2.5}
          style={{ stroke: roles.primary.main }}
        />
      </svg>
      <Stack direction="row" sx={{ gap: 2, flexWrap: 'wrap' }}>
        {(
          [
            ['rent', names.rent, undefined, roles.primary.main],
            ['charges', names.charges, '6 4', roles.text.secondary],
          ] as const
        ).map(([key, name, dash, colour]) => (
          <Stack
            key={key}
            direction="row"
            sx={{ gap: 0.75, alignItems: 'center' }}
          >
            <svg width={24} height={8} aria-hidden="true">
              <line
                x1={0}
                x2={24}
                y1={4}
                y2={4}
                strokeWidth={2.5}
                strokeDasharray={dash}
                style={{ stroke: colour }}
              />
            </svg>
            <Typography variant="body2">{name}</Typography>
          </Stack>
        ))}
      </Stack>
    </Stack>
  )
}
