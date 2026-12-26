// Charts drawn at the width of their box (openspec: layout, "The statistics
// page on wide screens", "Chart text at the phone's size"). The SVG's viewBox is
// the box's size in px, so one unit is one CSS pixel and the text keeps its
// size at every width; a wider box draws a wider chart, not a larger one.
import { useEffect, useState, type RefObject } from 'react'

export interface ChartSize {
  width: number
  height: number
}

/** A chart is at most this many times as tall as on a phone. */
const MAX_HEIGHT_GROWTH = 1.5

/**
 * The height of a chart `width` px wide: the phone's height, growing with the
 * width up to 1.5 times it, so a wide chart is not a thin strip.
 */
export function chartHeight(phone: ChartSize, width: number): number {
  const growth = Math.min(MAX_HEIGHT_GROWTH, Math.max(1, width / phone.width))
  return Math.round(phone.height * growth)
}

/**
 * The width in px of the element `ref` points at. It is `phoneWidth` on the
 * server, on the first render in the browser (so hydration matches) and where
 * `ResizeObserver` doesn't exist, then follows the element.
 */
export function useChartWidth(
  ref: RefObject<Element | null>,
  phoneWidth: number,
): number {
  const [width, setWidth] = useState(phoneWidth)
  useEffect(() => {
    const element = ref.current
    if (!element || typeof ResizeObserver === 'undefined') {
      return
    }
    const observer = new ResizeObserver((entries) => {
      const measured = Math.round(entries[entries.length - 1].contentRect.width)
      if (measured > 0) {
        setWidth(measured)
      }
    })
    observer.observe(element)
    return () => {
      observer.disconnect()
    }
  }, [ref])
  return width
}

/** The size to draw a chart at: its box's width and the height that goes with it. */
export function useChartSize(
  ref: RefObject<Element | null>,
  phone: ChartSize,
): ChartSize {
  const width = useChartWidth(ref, phone.width)
  return { width, height: chartHeight(phone, width) }
}
