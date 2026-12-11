// The geometry of the revenue line chart (Phase 8.13). Pure functions: they
// only turn numbers into coordinates, so the chart component stays simple and
// the maths can be tested.

// The size of the chart in SVG units (the SVG scales to the screen width) and
// the space kept free around the drawing for the labels.
export const CHART_WIDTH = 600
export const CHART_HEIGHT = 240
export const CHART_PADDING = { top: 16, right: 16, bottom: 32, left: 64 }

export interface ChartPoint {
  x: number
  y: number
}

// Rounds a maximum up to a "nice" number (1, 2, 5 or 10 times a power of ten)
// so the vertical axis shows round values: 1,230,000 becomes 2,000,000.
// A value of 0 or less gives 1, so the axis is never empty.
export function getNiceMax(value: number): number {
  if (!(value > 0)) {
    return 1
  }
  const magnitude = 10 ** Math.floor(Math.log10(value))
  const fraction = value / magnitude
  const niceFraction = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10
  return niceFraction * magnitude
}

// Places the values on the chart, one point per value, in order.
//
// The vertical axis goes from 0 (bottom) to `max` (top). The first value is at
// the RIGHT edge and the last value at the LEFT edge: the app is right to
// left, so time flows from right to left, like the previous/next arrows.
// A single value is placed in the middle.
export function buildChartPoints(values: readonly number[], max: number): ChartPoint[] {
  const innerWidth = CHART_WIDTH - CHART_PADDING.left - CHART_PADDING.right
  const innerHeight = CHART_HEIGHT - CHART_PADDING.top - CHART_PADDING.bottom
  const right = CHART_WIDTH - CHART_PADDING.right

  return values.map((value, index) => {
    const step = values.length > 1 ? index / (values.length - 1) : 0.5
    return {
      x: right - step * innerWidth,
      y: CHART_PADDING.top + innerHeight - (value / max) * innerHeight,
    }
  })
}

// How many days apart the labels of the horizontal axis are, so they never
// crowd each other: every day for a week, every 5th day for a month.
export function getLabelStep(pointCount: number): number {
  if (pointCount <= 8) return 1
  if (pointCount <= 16) return 2
  return 5
}
