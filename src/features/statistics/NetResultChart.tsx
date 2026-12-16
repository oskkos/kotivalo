// The net result as bars (openspec: statistics, "The net result chart"):
// plain SVG from the pure scale, drawn on the server too. A month below zero
// is below the marked zero line as well as in another colour; the exact
// figures are in the table beside it, so there are no hover tooltips.
import { roles } from '#/theme/roles'
import { BarLabel, CHART, EuroAxis, yOn, ZeroLine } from './EuroAxis'
import type { Bar } from './figures'
import { euroScale } from './scale'

export function NetResultChart({
  bars,
  label,
}: {
  bars: Bar[]
  label: string
}) {
  const scale = euroScale(bars.map((bar) => bar.net))
  const y = yOn(scale)
  const zero = y(0)
  const slot = (CHART.width - CHART.left - CHART.right) / bars.length
  const barWidth = Math.min(slot * 0.6, 28)
  return (
    <svg
      viewBox={`0 0 ${String(CHART.width)} ${String(CHART.height)}`}
      role="img"
      aria-label={label}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      <EuroAxis scale={scale} />
      {bars.map((bar, i) => {
        const x = CHART.left + i * slot + (slot - barWidth) / 2
        return (
          <g key={bar.key}>
            <rect
              data-testid="net-bar"
              data-negative={bar.net < 0 ? 'true' : undefined}
              x={x}
              y={Math.min(y(bar.net), zero)}
              width={barWidth}
              height={Math.max(Math.abs(y(bar.net) - zero), 1)}
              rx={3}
              style={{
                fill: bar.net < 0 ? roles.error.main : roles.primary.main,
              }}
            />
            <BarLabel bar={bar} x={x + barWidth / 2} />
          </g>
        )
      })}
      <ZeroLine y={zero} />
    </svg>
  )
}
