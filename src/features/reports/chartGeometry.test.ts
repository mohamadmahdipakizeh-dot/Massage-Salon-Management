import { describe, expect, it } from 'vitest'
import {
  buildChartPoints,
  CHART_HEIGHT,
  CHART_PADDING,
  CHART_WIDTH,
  getLabelStep,
  getNiceMax,
} from './chartGeometry'

describe('getNiceMax', () => {
  it('rounds up to 1, 2, 5 or 10 times a power of ten', () => {
    expect(getNiceMax(1230000)).toBe(2000000)
    expect(getNiceMax(2000000)).toBe(2000000)
    expect(getNiceMax(2000001)).toBe(5000000)
    expect(getNiceMax(5000000)).toBe(5000000)
    expect(getNiceMax(5000001)).toBe(10000000)
    expect(getNiceMax(7)).toBe(10)
    expect(getNiceMax(1)).toBe(1)
  })

  it('never returns 0, so the axis is never empty', () => {
    expect(getNiceMax(0)).toBe(1)
    expect(getNiceMax(-5)).toBe(1)
  })
})

describe('buildChartPoints', () => {
  const right = CHART_WIDTH - CHART_PADDING.right
  const left = CHART_PADDING.left
  const top = CHART_PADDING.top
  const bottom = CHART_HEIGHT - CHART_PADDING.bottom

  it('puts the first value at the right edge and the last at the left edge', () => {
    const points = buildChartPoints([0, 50, 100], 100)
    expect(points[0]?.x).toBe(right)
    expect(points[2]?.x).toBe(left)
    expect(points[1]?.x).toBe((right + left) / 2)
  })

  it('puts 0 on the bottom line and the maximum on the top line', () => {
    const points = buildChartPoints([0, 100], 100)
    expect(points[0]?.y).toBe(bottom)
    expect(points[1]?.y).toBe(top)
  })

  it('places a middle value halfway', () => {
    const points = buildChartPoints([50], 100)
    expect(points[0]?.y).toBe((top + bottom) / 2)
  })

  it('puts a single point in the middle of the width', () => {
    const points = buildChartPoints([10], 100)
    expect(points[0]?.x).toBe((right + left) / 2)
  })

  it('returns no points for no values', () => {
    expect(buildChartPoints([], 100)).toEqual([])
  })
})

describe('getLabelStep', () => {
  it('shows every day of a week and every 5th day of a month', () => {
    expect(getLabelStep(7)).toBe(1)
    expect(getLabelStep(12)).toBe(2)
    expect(getLabelStep(30)).toBe(5)
  })
})
