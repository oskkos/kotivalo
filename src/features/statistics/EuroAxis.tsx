// The euro axis of the statistics' bar charts: the grid lines and the amounts
// beside them. The zero line is the chart's own, drawn over its bars.
import { formatEuros } from '#/lib/format'
import { roles } from '#/theme/roles'
import type { Bar } from './figures'
import type { ChartSize } from './chart-width'
import type { Scale } from './scale'

/** The bar charts' sizes on a phone, in the SVG's own units; a wider box draws
 * the chart wider (`useChartSize`), with these margins. */
export const CHART = {
  width: 360,
  height: 200,
  left: 56,
  right: 8,
  top: 8,
  bottom: 24,
} as const

/** Where an amount is on the axis. */
export const yOn =
  (scale: Scale, size: ChartSize = CHART) =>
  (cents: number) =>
    CHART.top +
    ((scale.max - cents) / (scale.max - scale.min)) *
      (size.height - CHART.top - CHART.bottom)

export function EuroAxis({ scale, size }: { scale: Scale; size: ChartSize }) {
  const y = yOn(scale, size)
  return scale.ticks.map((tick) => (
    <g key={tick}>
      {tick !== 0 && (
        <line
          x1={CHART.left}
          x2={size.width - CHART.right}
          y1={y(tick)}
          y2={y(tick)}
          style={{ stroke: roles.line.divider }}
          strokeWidth={1}
        />
      )}
      <text
        x={CHART.left - 6}
        y={y(tick)}
        textAnchor="end"
        dominantBaseline="middle"
        fontSize={10}
        style={{ fill: roles.text.secondary }}
      >
        {formatEuros(tick)}
      </text>
    </g>
  ))
}

/** The month's number or the year under a bar, centred on `x`. */
export function BarLabel({
  bar,
  x,
  height,
}: {
  bar: Bar
  x: number
  height: number
}) {
  return (
    <text
      x={x}
      y={height - 8}
      textAnchor="middle"
      fontSize={10}
      style={{ fill: roles.text.secondary }}
    >
      {bar.key.length > 4 ? String(Number(bar.key.slice(5))) : bar.key}
    </text>
  )
}

export function ZeroLine({ y, width }: { y: number; width: number }) {
  return (
    <line
      x1={CHART.left}
      x2={width - CHART.right}
      y1={y}
      y2={y}
      style={{ stroke: roles.text.secondary }}
      strokeWidth={1.5}
    />
  )
}
