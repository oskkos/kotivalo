// The time axis of the rent and charges chart (openspec: statistics, "The
// years on the time axis"): each year is named where it starts, at its
// January, and the first and the last month are named with their year where
// there is room. The drawing is server-rendered and can't measure text, so
// a label's width is estimated from its characters, on the wide side: a
// month's label is left out rather than drawn over a year's.
import type { Month } from '#/features/recurring-amounts/periods'

/** A label, placed in the plot's own units from its left edge. */
export interface AxisLabel {
  /** `2026` for a year, `10/2025` for a month. */
  text: string
  kind: 'year' | 'month'
  /** Where the label's month starts, from 0 to `width`. */
  x: number
  /** Which side of `x` the text lies on. */
  anchor: 'start' | 'end'
}

/** The estimated width of one character at the chart's font size, and the gap between labels. */
const CHARACTER = 6
const GAP = 4

const index = (month: Month) =>
  Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1

/** Two digits for the month, as in the statistics' tables: `03/2026`. */
const monthText = (month: Month) => `${month.slice(5, 7)}/${month.slice(0, 4)}`

const extent = (label: AxisLabel): [number, number] => {
  const size = label.text.length * CHARACTER
  return label.anchor === 'start'
    ? [label.x, label.x + size]
    : [label.x - size, label.x]
}

const touches = (a: AxisLabel, b: AxisLabel): boolean => {
  const [a0, a1] = extent(a)
  const [b0, b1] = extent(b)
  return a0 < b1 + GAP && b0 < a1 + GAP
}

/**
 * The labels of the months `from` to `to`, drawn over `width` units. A year
 * that starts in the last months runs past the plot's right edge: the chart
 * leaves room for it there.
 */
export function timeAxis(from: Month, to: Month, width = 282): AxisLabel[] {
  const first = index(from)
  const months = index(to) - first + 1
  const at = (month: Month) => ((index(month) - first) / months) * width
  const years: AxisLabel[] = []
  for (let i = first; i < first + months; i++) {
    if (i % 12 === 0) {
      years.push({
        text: String(i / 12),
        kind: 'year',
        x: ((i - first) / months) * width,
        anchor: 'start',
      })
    }
  }
  const labels = [...years]
  const months_: AxisLabel[] = []
  if (first % 12 !== 0) {
    months_.push({
      text: monthText(from),
      kind: 'month',
      x: at(from),
      anchor: 'start',
    })
  }
  if (to !== from) {
    months_.push({
      text: monthText(to),
      kind: 'month',
      x: width,
      anchor: 'end',
    })
  }
  for (const label of months_) {
    if (!labels.some((other) => touches(label, other))) {
      labels.push(label)
    }
  }
  return labels.sort((a, b) => extent(a)[0] - extent(b)[0])
}
