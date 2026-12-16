// The net result as bars (openspec: statistics, "The net result chart"):
// plain SVG from the pure scale, drawn on the server too. A month below zero
// is below the marked zero line as well as in another colour; the exact
// figures are in the table beside it, so there are no hover tooltips.
import { formatEuros } from '#/lib/format'
import { roles } from '#/theme/roles'
import type { Bar } from './figures'
import { euroScale } from './scale'

const WIDTH = 360
const HEIGHT = 200
const LEFT = 56
const RIGHT = 8
const TOP = 8
const BOTTOM = 24

export function NetResultChart({
  bars,
  label,
}: {
  bars: Bar[]
  label: string
}) {
  const scale = euroScale(bars.map((bar) => bar.net))
  const plotWidth = WIDTH - LEFT - RIGHT
  const plotHeight = HEIGHT - TOP - BOTTOM
  const y = (cents: number) =>
    TOP + ((scale.max - cents) / (scale.max - scale.min)) * plotHeight
  const zero = y(0)
  const slot = plotWidth / bars.length
  const barWidth = Math.min(slot * 0.6, 28)
  return (
    <svg
      viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
      role="img"
      aria-label={label}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {scale.ticks.map((tick) => (
        <g key={tick}>
          {tick !== 0 && (
            <line
              x1={LEFT}
              x2={WIDTH - RIGHT}
              y1={y(tick)}
              y2={y(tick)}
              style={{ stroke: roles.line.divider }}
              strokeWidth={1}
            />
          )}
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
      {bars.map((bar, i) => {
        const x = LEFT + i * slot + (slot - barWidth) / 2
        const top = Math.min(y(bar.net), zero)
        const height = Math.max(Math.abs(y(bar.net) - zero), 1)
        return (
          <g key={bar.key}>
            <rect
              data-testid="net-bar"
              data-negative={bar.net < 0 ? 'true' : undefined}
              x={x}
              y={top}
              width={barWidth}
              height={height}
              rx={3}
              style={{
                fill: bar.net < 0 ? roles.error.main : roles.primary.main,
              }}
            />
            <text
              x={x + barWidth / 2}
              y={HEIGHT - 8}
              textAnchor="middle"
              fontSize={10}
              style={{ fill: roles.text.secondary }}
            >
              {bar.key.length > 4 ? String(Number(bar.key.slice(5))) : bar.key}
            </text>
          </g>
        )
      })}
      <line
        x1={LEFT}
        x2={WIDTH - RIGHT}
        y1={zero}
        y2={zero}
        style={{ stroke: roles.text.secondary }}
        strokeWidth={1.5}
      />
    </svg>
  )
}
