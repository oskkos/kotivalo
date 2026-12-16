// The euro axis of the statistics charts (openspec: statistics, "The net
// result chart"): round tick values with zero always among them, so the bars
// rise and fall from a marked zero line. Pure: the charts draw with these.

export interface Scale {
  /** Ascending, in cents, evenly spaced; includes 0. */
  ticks: number[]
  /** The first and the last tick: the axis' ends. */
  min: number
  max: number
}

const STEP_FACTORS = [1, 2, 5, 10] as const

/** The smallest 1, 2 or 5 times a power of ten that is at least `euros`. */
function niceStep(euros: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(euros))
  const factor = STEP_FACTORS.find((f) => f * magnitude >= euros) ?? 10
  return factor * magnitude
}

/**
 * The axis for values in cents: from the lowest value (or 0) to the highest
 * (or 0), in steps of 1, 2 or 5 times a power of ten euros, about `ticks`
 * of them. With nothing above or below zero the axis is 0–100 €.
 */
export function euroScale(values: readonly number[], ticks = 5): Scale {
  const low = Math.min(0, ...values)
  const high = Math.max(0, ...values)
  const stepCents =
    low === 0 && high === 0
      ? 5000
      : Math.max(1, niceStep((high - low) / 100 / (ticks - 1))) * 100
  const min = Math.floor(low / stepCents) * stepCents
  const max =
    low === 0 && high === 0
      ? 2 * stepCents
      : Math.ceil(high / stepCents) * stepCents
  const marks: number[] = []
  for (let tick = min; tick <= max; tick += stepCents) {
    marks.push(tick)
  }
  return { ticks: marks, min, max }
}
