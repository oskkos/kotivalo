// Line charts for the developer reference, drawn by Mermaid in the browser.

export interface Line {
  name: string
  values: number[]
}

/** At least 3:1 against the site's light and dark backgrounds. */
export const CHART_COLOURS = ['#8b5cf6', '#d97706', '#0d9488']

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')

/** `2026-12-23` → `23 Dec`. */
export function shortDate(iso: string): string {
  return `${String(Number(iso.slice(8, 10)))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`
}

/** The axis's end: the next round number above the highest value. */
function axisEnd(highest: number): number {
  const step = 10 ** Math.floor(Math.log10(Math.max(highest, 1))) / 2
  return (Math.floor(highest / step) + 1) * step
}

/** A chart whose value axis starts at zero; the dates are evenly apart. */
export function lineChart(
  title: string,
  dates: string[],
  lines: Line[],
): string {
  const highest = Math.max(0, ...lines.flatMap((line) => line.values))
  return [
    '```mermaid',
    '---',
    'config:',
    '  themeVariables:',
    '    xyChart:',
    `      plotColorPalette: "${CHART_COLOURS.join(', ')}"`,
    '---',
    'xychart',
    `  title "${title}"`,
    `  x-axis [${dates.map((date) => `"${shortDate(date)}"`).join(', ')}]`,
    `  y-axis 0 --> ${String(axisEnd(highest))}`,
    ...lines.map((line) => `  line "${line.name}" [${line.values.join(', ')}]`),
    '```',
  ].join('\n')
}
